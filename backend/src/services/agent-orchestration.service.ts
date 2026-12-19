import { randomUUID } from "node:crypto";
import {
  DEFAULT_WORKSPACE_SETTINGS,
  isSnapshotStopped,
  type AgentSnapshotView,
  type AnswerSubmissionView,
  type ConversationMessage,
  type ResponseResult,
  type SubmitMessageView,
} from "@creatorflow/shared";
import { AgentRequestError, type AgentClient, type AgentResponseView } from "@fal-ai/client";
import { HttpError } from "../middleware/http-error.js";
import { toConversationDetail } from "../storage/mappers.js";
import type {
  AnswerCommand,
  CancelCommand,
  ConversationStore,
  DatabaseData,
  MessageCommand,
  StoredCommand,
  StoredConversation,
} from "../storage/types.js";
import { fingerprint } from "../utils/canonical.js";
import { formatAnswerForDisplay } from "./answer-format.js";
import { validateAnswer } from "./answer-validation.js";
import { buildAgentRequest } from "./request-builder.js";
import { extractCreativeDirection, serializeSnapshot, toSdkAnswer } from "./serializers.js";

export class AgentOrchestrationService {
  private readonly commandLocks = new Map<string, Promise<void>>();

  constructor(
    private readonly store: ConversationStore,
    private readonly getAgentClient: () => AgentClient,
  ) {}

  submitMessage(
    ownerId: string,
    conversationId: string,
    input: SubmitMessageView,
  ): Promise<ResponseResult> {
    return this.withCommandLock(input.commandId, () =>
      this.submitMessageLocked(ownerId, conversationId, input),
    );
  }

  getResponse(ownerId: string, responseId: string): Promise<ResponseResult> {
    return this.withCommandLock(`observe-${responseId}`, async () => {
      const conversation = this.locateResponse(ownerId, responseId);
      const ownedConversation = await conversation;
      const response = await this.agent().responses.retrieve(responseId);
      return this.projectResponse(ownerId, ownedConversation.id, response);
    });
  }

  async streamResponse(
    ownerId: string,
    responseId: string,
    signal: AbortSignal,
    onSnapshot: (result: ResponseResult) => void | Promise<void>,
  ): Promise<void> {
    const conversation = await this.locateResponse(ownerId, responseId);
    const stream = this.agent().responses.stream(responseId, {
      signal,
      maxReconnects: 3,
      reconnectDelayMs: 500,
    });

    for await (const response of stream) {
      const result = await this.projectResponse(ownerId, conversation.id, response);
      await onSnapshot(result);
      if (isSnapshotStopped(result.snapshot)) {
        break;
      }
    }
  }

  answerInput(
    ownerId: string,
    responseId: string,
    input: AnswerSubmissionView,
  ): Promise<ResponseResult> {
    return this.withCommandLock(input.commandId, () =>
      this.answerInputLocked(ownerId, responseId, input),
    );
  }

  cancelResponse(ownerId: string, responseId: string, commandId: string): Promise<ResponseResult> {
    return this.withCommandLock(commandId, () =>
      this.cancelResponseLocked(ownerId, responseId, commandId),
    );
  }

  private async submitMessageLocked(
    ownerId: string,
    conversationId: string,
    input: SubmitMessageView,
  ): Promise<ResponseResult> {
    const clientFingerprint = fingerprint({
      content: input.content,
      refineArtifactId: input.refineArtifactId,
    });
    const existing = await this.store.read((data) =>
      data.commands.find(
        (command) => command.commandId === input.commandId && command.ownerId === ownerId,
      ),
    );

    if (existing) {
      if (
        existing.kind !== "message" ||
        existing.conversationId !== conversationId ||
        existing.clientFingerprint !== clientFingerprint
      ) {
        throw new HttpError(
          409,
          "COMMAND_CONFLICT",
          "This command ID was already used for a different request.",
          { commandId: input.commandId },
        );
      }
      if (existing.responseId) {
        return this.getResponse(ownerId, existing.responseId);
      }
      return this.executeMessageCommand(existing);
    }

    const prepared = await this.store.read((data) => {
      const conversation = requireConversation(data, ownerId, conversationId);
      this.assertSubmissionAvailable(conversation, input.refineArtifactId);
      return {
        conversation,
        settings: { ...DEFAULT_WORKSPACE_SETTINGS, ...data.settings[ownerId] },
      };
    });
    const sdkRequest = buildAgentRequest(
      prepared.conversation,
      input.content,
      input.refineArtifactId,
      prepared.settings,
    );

    const command = await this.store.transaction((data) => {
      const conversation = requireConversation(data, ownerId, conversationId);
      this.assertSubmissionAvailable(conversation, input.refineArtifactId);
      const now = new Date().toISOString();
      const userMessage = createUserMessage(input, now);
      const newCommand: MessageCommand = {
        id: randomUUID(),
        kind: "message",
        ownerId,
        conversationId,
        commandId: input.commandId,
        clientFingerprint,
        idempotencyKey: input.commandId,
        status: "submitting",
        responseId: null,
        sdkRequest,
        error: null,
        createdAt: now,
        updatedAt: now,
      };

      if (!conversation.messages.some((message) => message.role === "user")) {
        conversation.title = createTitle(input.content);
      }
      conversation.messages.push(userMessage);
      conversation.updatedAt = now;
      data.commands.push(newCommand);
      return newCommand;
    });

    return this.executeMessageCommand(command);
  }

  private async executeMessageCommand(command: MessageCommand): Promise<ResponseResult> {
    await this.markCommandSubmitting(command);

    try {
      const response = await this.agent().responses.create(command.sdkRequest, {
        idempotencyKey: command.idempotencyKey,
      });
      return await this.store.transaction((data) => {
        const currentCommand = requireCommand(data, command.ownerId, command.id);
        if (currentCommand.kind !== "message") {
          throw new HttpError(409, "COMMAND_CONFLICT", "The saved command type changed.");
        }
        const conversation = requireConversation(data, command.ownerId, command.conversationId);
        const snapshot = serializeSnapshot(response);
        currentCommand.status = "accepted";
        currentCommand.responseId = snapshot.responseId;
        currentCommand.error = null;
        currentCommand.updatedAt = new Date().toISOString();

        const userMessage = conversation.messages.find(
          (message) => message.commandId === command.commandId,
        );
        if (userMessage) {
          userMessage.deliveryStatus = "accepted";
          userMessage.deliveryError = null;
          userMessage.responseId = snapshot.responseId;
          userMessage.updatedAt = new Date().toISOString();
        }

        this.projectSnapshotInData(conversation, snapshot);
        return { conversation: toConversationDetail(conversation), snapshot };
      });
    } catch (error) {
      await this.markCommandFailed(command, error);
      throw this.commandError(command, error);
    }
  }

  private async answerInputLocked(
    ownerId: string,
    responseId: string,
    input: AnswerSubmissionView,
  ): Promise<ResponseResult> {
    const conversation = await this.locateResponse(ownerId, responseId);
    const clientFingerprint = fingerprint({
      inputRequestId: input.inputRequestId,
      answer: input.answer,
    });
    const existing = await this.store.read(
      (data) =>
        data.commands
          .filter(
            (command) =>
              command.ownerId === ownerId &&
              command.kind === "answer" &&
              command.responseId === responseId &&
              command.inputRequestId === input.inputRequestId,
          )
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0],
    );

    if (
      existing &&
      (existing.kind !== "answer" || existing.clientFingerprint !== clientFingerprint)
    ) {
      throw new HttpError(
        409,
        "ANSWER_CONFLICT",
        "A different answer was already saved for this input. Refresh before changing it.",
        { responseId, commandId: existing.commandId },
      );
    }

    // Re-read first: a retry may find that its answer was already accepted and
    // the pending input has disappeared. Observation alone never resubmits it.
    const latest = await this.getResponse(ownerId, responseId);
    if (existing?.status === "accepted") {
      return latest;
    }

    const pendingInput = latest.snapshot.pendingInputs.find(
      (item) => item.id === input.inputRequestId,
    );
    if (!pendingInput) {
      if (existing) {
        return latest;
      }
      throw new HttpError(
        409,
        "INPUT_NOT_PENDING",
        "This input is no longer pending. Refresh the response before answering.",
        { responseId },
      );
    }
    validateAnswer(pendingInput, input.answer);

    if (existing) {
      return this.executeAnswerCommand(existing);
    }

    const command = await this.store.transaction((data) => {
      const owned = requireConversation(data, ownerId, conversation.id);
      const latestSnapshot = owned.messages.find(
        (message) => message.role === "assistant" && message.responseId === responseId,
      )?.response;
      const latestInput = latestSnapshot?.pendingInputs.find(
        (item) => item.id === input.inputRequestId,
      );
      if (!latestInput) {
        throw new HttpError(409, "INPUT_NOT_PENDING", "This input is no longer pending.", {
          responseId,
        });
      }
      validateAnswer(latestInput, input.answer);
      this.assertNoSavedSubmission(owned);

      const now = new Date().toISOString();
      const answerRequest = {
        inputRequestId: input.inputRequestId,
        answer: input.answer,
      };
      const userMessage: ConversationMessage = {
        ...createBaseMessage("user", formatAnswerForDisplay(latestInput, input.answer), now),
        id: randomUUID(),
        commandId: input.commandId,
        deliveryStatus: "sending",
        answerRequest,
      };
      const newCommand: AnswerCommand = {
        id: randomUUID(),
        kind: "answer",
        ownerId,
        conversationId: owned.id,
        commandId: input.commandId,
        clientFingerprint,
        idempotencyKey: input.commandId,
        status: "submitting",
        responseId,
        inputRequestId: input.inputRequestId,
        sdkRequest: {
          input_request_id: input.inputRequestId,
          answer: toSdkAnswer(input.answer),
        },
        error: null,
        createdAt: now,
        updatedAt: now,
      };

      owned.messages.push(userMessage);
      owned.activeResponseId = responseId;
      owned.updatedAt = now;
      data.commands.push(newCommand);
      return newCommand;
    });

    return this.executeAnswerCommand(command);
  }

  private async executeAnswerCommand(command: AnswerCommand): Promise<ResponseResult> {
    await this.markCommandSubmitting(command);

    try {
      if (!command.responseId) {
        throw new HttpError(409, "RESPONSE_REQUIRED", "An answer requires its response ID.");
      }
      const response = await this.agent().responses.answer(command.responseId, command.sdkRequest, {
        idempotencyKey: command.idempotencyKey,
      });
      return await this.store.transaction((data) => {
        const currentCommand = requireCommand(data, command.ownerId, command.id);
        const conversation = requireConversation(data, command.ownerId, command.conversationId);
        const snapshot = serializeSnapshot(response);
        currentCommand.status = "accepted";
        currentCommand.error = null;
        currentCommand.updatedAt = new Date().toISOString();
        const userMessage = conversation.messages.find(
          (message) => message.commandId === command.commandId,
        );
        if (userMessage) {
          userMessage.deliveryStatus = "accepted";
          userMessage.deliveryError = null;
          userMessage.updatedAt = new Date().toISOString();
        }
        this.projectSnapshotInData(conversation, snapshot);
        return { conversation: toConversationDetail(conversation), snapshot };
      });
    } catch (error) {
      await this.markCommandFailed(command, error);
      throw this.commandError(command, error);
    }
  }

  private async cancelResponseLocked(
    ownerId: string,
    responseId: string,
    commandId: string,
  ): Promise<ResponseResult> {
    const conversation = await this.locateResponse(ownerId, responseId);
    const existing = await this.store.read((data) => {
      const byCommandId = data.commands.find(
        (command) => command.commandId === commandId && command.ownerId === ownerId,
      );
      if (byCommandId) {
        return byCommandId;
      }
      // A reload creates a fresh browser command ID. Resume the latest saved
      // cancellation for this response so its original idempotency key is kept.
      return data.commands
        .filter(
          (command) =>
            command.ownerId === ownerId &&
            command.kind === "cancel" &&
            command.responseId === responseId,
        )
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
    });

    if (existing) {
      if (existing.kind !== "cancel" || existing.responseId !== responseId) {
        throw new HttpError(409, "COMMAND_CONFLICT", "This cancellation command is invalid.", {
          commandId,
        });
      }
      if (existing.status === "accepted") {
        return this.getResponse(ownerId, responseId);
      }
      return this.executeCancelCommand(existing);
    }

    const command = await this.store.transaction((data) => {
      const owned = requireConversation(data, ownerId, conversation.id);
      const now = new Date().toISOString();
      const newCommand: CancelCommand = {
        id: randomUUID(),
        kind: "cancel",
        ownerId,
        conversationId: owned.id,
        commandId,
        clientFingerprint: fingerprint({ responseId }),
        idempotencyKey: commandId,
        status: "submitting",
        responseId,
        sdkRequest: null,
        error: null,
        createdAt: now,
        updatedAt: now,
      };
      data.commands.push(newCommand);
      return newCommand;
    });

    return this.executeCancelCommand(command);
  }

  private async executeCancelCommand(command: CancelCommand): Promise<ResponseResult> {
    await this.markCommandSubmitting(command);

    try {
      if (!command.responseId) {
        throw new HttpError(409, "RESPONSE_REQUIRED", "Cancellation requires a response ID.");
      }
      const response = await this.agent().responses.cancel(command.responseId, {
        idempotencyKey: command.idempotencyKey,
      });
      return await this.store.transaction((data) => {
        const currentCommand = requireCommand(data, command.ownerId, command.id);
        const conversation = requireConversation(data, command.ownerId, command.conversationId);
        const snapshot = serializeSnapshot(response);
        currentCommand.status = "accepted";
        currentCommand.error = null;
        currentCommand.updatedAt = new Date().toISOString();
        this.projectSnapshotInData(conversation, snapshot);
        return { conversation: toConversationDetail(conversation), snapshot };
      });
    } catch (error) {
      await this.markCommandFailed(command, error);
      throw this.commandError(command, error);
    }
  }

  private async projectResponse(
    ownerId: string,
    conversationId: string,
    response: AgentResponseView,
  ): Promise<ResponseResult> {
    return this.store.transaction((data) => {
      const conversation = requireConversation(data, ownerId, conversationId);
      const snapshot = serializeSnapshot(response);
      this.projectSnapshotInData(conversation, snapshot);
      return { conversation: toConversationDetail(conversation), snapshot };
    });
  }

  private projectSnapshotInData(
    conversation: StoredConversation,
    snapshot: AgentSnapshotView,
  ): void {
    const now = new Date().toISOString();
    const { content, direction } = extractCreativeDirection(snapshot.outputText);
    const sourceMessage = conversation.messages.find(
      (message) => message.role === "user" && message.responseId === snapshot.responseId,
    );
    let assistantMessage = conversation.messages.find(
      (message) => message.role === "assistant" && message.responseId === snapshot.responseId,
    );
    const referenceArtifactIds = sourceMessage?.refineArtifactId
      ? [sourceMessage.refineArtifactId]
      : (assistantMessage?.referenceArtifactIds ?? []);

    if (!assistantMessage) {
      assistantMessage = {
        ...createBaseMessage("assistant", content, now),
        id: `assistant-${snapshot.responseId}`,
        responseId: snapshot.responseId,
      };
      conversation.messages.push(assistantMessage);
    }

    assistantMessage.content = content;
    assistantMessage.updatedAt = now;
    assistantMessage.response = snapshot;
    assistantMessage.artifactIds = snapshot.artifacts.map((artifact) => artifact.id);
    assistantMessage.referenceArtifactIds = referenceArtifactIds;
    assistantMessage.creativeDirection = direction;
    assistantMessage.deliveryStatus = "accepted";
    assistantMessage.deliveryError = null;

    for (const artifact of snapshot.artifacts) {
      const existingIndex = conversation.artifacts.findIndex(
        (item) => item.id === artifact.id && item.revision === artifact.revision,
      );
      const existing = conversation.artifacts[existingIndex];
      const record = {
        ...artifact,
        conversationId: conversation.id,
        responseId: snapshot.responseId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      if (existingIndex >= 0) {
        conversation.artifacts[existingIndex] = record;
      } else {
        conversation.artifacts.push(record);
      }
    }

    conversation.falConversationId = snapshot.conversationId;
    conversation.activeResponseId = isSnapshotStopped(snapshot) ? null : snapshot.responseId;
    conversation.updatedAt = now;
  }

  private async markCommandSubmitting(command: StoredCommand): Promise<void> {
    await this.store.transaction((data) => {
      const current = requireCommand(data, command.ownerId, command.id);
      const conversation = requireConversation(data, command.ownerId, command.conversationId);
      const now = new Date().toISOString();
      current.status = "submitting";
      current.error = null;
      current.updatedAt = now;
      const userMessage = conversation.messages.find(
        (message) => message.commandId === command.commandId,
      );
      if (userMessage) {
        userMessage.deliveryStatus = "sending";
        userMessage.deliveryError = null;
        userMessage.updatedAt = now;
      }
      if (command.kind === "answer" && command.responseId) {
        conversation.activeResponseId = command.responseId;
      }
      conversation.updatedAt = now;
    });
  }

  private async markCommandFailed(command: StoredCommand, error: unknown): Promise<void> {
    const failure = publicFailure(error);
    await this.store.transaction((data) => {
      const current = requireCommand(data, command.ownerId, command.id);
      const conversation = requireConversation(data, command.ownerId, command.conversationId);
      const now = new Date().toISOString();
      current.status = "failed";
      current.error = failure;
      current.updatedAt = now;
      const userMessage = conversation.messages.find(
        (message) => message.commandId === command.commandId,
      );
      if (userMessage) {
        userMessage.deliveryStatus = "failed";
        userMessage.deliveryError = failure.message;
        userMessage.updatedAt = now;
      }
      if (command.kind === "answer" && command.responseId) {
        conversation.activeResponseId = command.responseId;
      }
      conversation.updatedAt = now;
    });
  }

  private assertSubmissionAvailable(
    conversation: StoredConversation,
    refineArtifactId: string | null,
  ): void {
    this.assertNoSavedSubmission(conversation);
    const awaitingInput = conversation.messages.some(
      (message) =>
        message.response &&
        (message.response.pendingInputs.length > 0 || message.response.pendingSubmission !== null),
    );
    if (awaitingInput) {
      throw new HttpError(
        409,
        "INPUT_PENDING",
        "Answer the agent’s pending input or retry its saved answer before starting another request.",
      );
    }
    if (conversation.activeResponseId) {
      throw new HttpError(
        409,
        "GENERATION_IN_PROGRESS",
        "The current response is still active. Reconnect to it before starting another.",
        { responseId: conversation.activeResponseId },
      );
    }

    if (refineArtifactId) {
      const artifact = conversation.artifacts.find((item) => item.id === refineArtifactId);
      if (!artifact || artifact.conversationId !== conversation.id) {
        throw new HttpError(
          400,
          "INVALID_REFERENCE",
          "Choose an artifact from this conversation as the reference.",
        );
      }
      if (artifact.mediaType !== "image") {
        throw new HttpError(400, "INVALID_REFERENCE", "Version 1 supports image references only.");
      }
    }
  }

  private assertNoSavedSubmission(conversation: StoredConversation): void {
    if (conversation.messages.some((message) => message.deliveryStatus === "sending")) {
      throw new HttpError(
        409,
        "SAVED_COMMAND_PENDING",
        "A saved request needs to be resumed before starting another one.",
      );
    }
  }

  private locateResponse(ownerId: string, responseId: string): Promise<StoredConversation> {
    return this.store.read((data) => {
      const conversation = data.conversations.find(
        (item) =>
          item.ownerId === ownerId &&
          (item.messages.some((message) => message.responseId === responseId) ||
            data.commands.some(
              (command) =>
                command.ownerId === ownerId &&
                command.conversationId === item.id &&
                command.responseId === responseId,
            )),
      );
      if (!conversation) {
        throw new HttpError(404, "RESPONSE_NOT_FOUND", "Response not found.", { responseId });
      }
      return conversation;
    });
  }

  private agent(): AgentClient {
    try {
      return this.getAgentClient();
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }
      throw new HttpError(
        503,
        "AGENT_NOT_CONFIGURED",
        error instanceof Error ? error.message : "The fal Agent client is not configured.",
      );
    }
  }

  private commandError(command: StoredCommand, error: unknown): HttpError {
    const details = {
      commandId: command.commandId,
      responseId: command.responseId ?? undefined,
    };

    if (error instanceof HttpError) {
      return new HttpError(error.status, error.code, error.message, {
        ...error.details,
        ...details,
      });
    }
    if (error instanceof AgentRequestError) {
      return new HttpError(
        error.status && error.status < 500 ? error.status : 502,
        "AGENT_REQUEST_FAILED",
        error.message,
        {
          ...details,
          responseId: error.responseId ?? command.responseId ?? undefined,
          status: error.status,
        },
      );
    }
    return new HttpError(
      502,
      "AGENT_REQUEST_FAILED",
      "The agent request could not be completed. Resume the saved request to try again.",
      details,
    );
  }

  private async withCommandLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.commandLocks.get(key) ?? Promise.resolve();
    const result = previous.then(operation, operation);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.commandLocks.set(key, tail);

    try {
      return await result;
    } finally {
      if (this.commandLocks.get(key) === tail) {
        this.commandLocks.delete(key);
      }
    }
  }
}

function requireConversation(
  data: DatabaseData,
  ownerId: string,
  conversationId: string,
): StoredConversation {
  const conversation = data.conversations.find(
    (item) => item.id === conversationId && item.ownerId === ownerId,
  );
  if (!conversation) {
    throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Conversation not found.");
  }
  return conversation;
}

function requireCommand(data: DatabaseData, ownerId: string, commandId: string): StoredCommand {
  const command = data.commands.find((item) => item.id === commandId && item.ownerId === ownerId);
  if (!command) {
    throw new HttpError(404, "COMMAND_NOT_FOUND", "Saved command not found.");
  }
  return command;
}

function createBaseMessage(
  role: "user" | "assistant",
  content: string,
  now: string,
): ConversationMessage {
  return {
    id: randomUUID(),
    role,
    content,
    createdAt: now,
    updatedAt: now,
    responseId: null,
    commandId: null,
    artifactIds: [],
    referenceArtifactIds: [],
    creativeDirection: null,
    response: null,
    deliveryStatus: "accepted",
    deliveryError: null,
    refineArtifactId: null,
    answerRequest: null,
  };
}

function createUserMessage(input: SubmitMessageView, now: string): ConversationMessage {
  return {
    ...createBaseMessage("user", input.content, now),
    commandId: input.commandId,
    deliveryStatus: "sending",
    refineArtifactId: input.refineArtifactId,
    referenceArtifactIds: input.refineArtifactId ? [input.refineArtifactId] : [],
  };
}

function createTitle(content: string): string {
  const normalized = content.trim().replace(/\s+/g, " ");
  return normalized.length > 60 ? `${normalized.slice(0, 57)}…` : normalized;
}

function publicFailure(error: unknown): { code: string; message: string } {
  if (error instanceof HttpError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof AgentRequestError) {
    return { code: "AGENT_REQUEST_FAILED", message: error.message };
  }
  return {
    code: "AGENT_REQUEST_FAILED",
    message: "The agent request could not be completed. Resume the saved request to try again.",
  };
}
