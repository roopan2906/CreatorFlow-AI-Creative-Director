import assert from "node:assert/strict";
import test from "node:test";
import type {
  AgentArtifact,
  AgentClient,
  AgentInputRequest,
  AgentRequest,
  AgentResponseView,
} from "@fal-ai/client";
import { HttpError } from "../src/middleware/http-error.js";
import { AgentOrchestrationService } from "../src/services/agent-orchestration.service.js";
import { ConversationService } from "../src/services/conversation.service.js";
import { createTemporaryStore, responseFixture } from "./helpers.js";

const imageArtifact: AgentArtifact = {
  id: "artifact_1",
  type: "fal.artifact",
  kind: "media",
  media_type: "image",
  revision: 1,
  files: [
    {
      role: "generated",
      url: "https://media.example/image.png",
      mime_type: "image/png",
    },
  ],
};

const clarification: AgentInputRequest = {
  id: "input_1",
  type: "fal.input_request",
  kind: "clarification",
  status: "pending",
  prompt: "Choose a format",
  questions: [
    {
      id: "question_1",
      text: "Which format?",
      multiple: false,
      allow_text: false,
      options: [{ id: "option_1", label: "Portrait" }],
    },
  ],
};

test("message retries are idempotent and follow-ups reuse conversation and artifact context", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const conversations = new ConversationService(temporary.store);
  const created = await conversations.create("owner-a");
  let currentResponse = responseFixture({ id: "resp_1", status: "queued", phase: "queued" });
  let createCalls = 0;
  let capturedRequest: AgentRequest | undefined;
  let capturedKey: string | undefined;

  const agent = {
    responses: {
      create: async (request: AgentRequest, options: { idempotencyKey?: string }) => {
        createCalls += 1;
        capturedRequest = request;
        capturedKey = options.idempotencyKey;
        return currentResponse;
      },
      retrieve: async () => currentResponse,
    },
  } as unknown as AgentClient;
  const orchestration = new AgentOrchestrationService(temporary.store, () => agent);
  const input = {
    commandId: "command-1",
    content: "Create a premium coffee poster",
    refineArtifactId: null,
  };

  const first = await orchestration.submitMessage("owner-a", created.id, input);
  assert.equal(first.snapshot.responseId, "resp_1");
  assert.equal(first.conversation.activeResponseId, "resp_1");
  assert.equal(createCalls, 1);
  assert.equal(capturedKey, "command-1");

  await orchestration.submitMessage("owner-a", created.id, input);
  assert.equal(createCalls, 1, "A retry must not create another response");

  await assert.rejects(
    orchestration.submitMessage("owner-a", created.id, {
      ...input,
      content: "A different request with the same command ID",
    }),
    (error: unknown) => {
      assert.equal((error as HttpError).code, "COMMAND_CONFLICT");
      return true;
    },
  );

  currentResponse = responseFixture({
    id: "resp_1",
    status: "completed",
    phase: "finished",
    outputText:
      'Ready.<creatorflow_direction>{"content_type":"Poster","subject":"Coffee","visual_style":"Luxury","colour_direction":"Black and gold","mood":"Cinematic","aspect_ratio":"9:16","target_platform":"Instagram"}</creatorflow_direction>',
    artifacts: [imageArtifact],
  });
  const completed = await orchestration.getResponse("owner-a", "resp_1");
  assert.equal(completed.conversation.activeResponseId, null);
  assert.equal(completed.conversation.artifacts.length, 1);
  assert.equal(completed.conversation.messages.at(-1)?.creativeDirection?.subject, "Coffee");

  currentResponse = responseFixture({ id: "resp_2", status: "queued", phase: "queued" });
  await orchestration.submitMessage("owner-a", created.id, {
    commandId: "command-2",
    content: "Make the lighting warmer",
    refineArtifactId: "artifact_1",
  });

  assert.equal(createCalls, 2);
  assert.equal(capturedRequest?.conversation, "fal-conversation-test");
  const structuredInput = capturedRequest?.input;
  assert.equal(typeof structuredInput === "string", false);
  if (typeof structuredInput !== "string") {
    assert.deepEqual(structuredInput[0].content[1], {
      type: "fal.input_artifact",
      artifact_id: "artifact_1",
      revision: 1,
    });
  }
});

test("a configuration failure can be corrected and resumed with the same command", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const conversations = new ConversationService(temporary.store);
  const created = await conversations.create("owner-a");
  let available = false;
  let createCalls = 0;
  const agent = {
    responses: {
      create: async () => {
        createCalls += 1;
        return responseFixture({ id: "resp_recovery", status: "queued" });
      },
      retrieve: async () => responseFixture({ id: "resp_recovery", status: "queued" }),
    },
  } as unknown as AgentClient;
  const orchestration = new AgentOrchestrationService(temporary.store, () => {
    if (!available) {
      throw new Error("FAL_KEY is not configured");
    }
    return agent;
  });
  const input = {
    commandId: "command-recovery",
    content: "Generate a blue mug",
    refineArtifactId: null,
  };

  await assert.rejects(
    orchestration.submitMessage("owner-a", created.id, input),
    (error: unknown) => {
      assert.equal((error as HttpError).status, 503);
      return true;
    },
  );
  const failed = await conversations.get("owner-a", created.id);
  assert.equal(failed.messages[0].deliveryStatus, "failed");

  available = true;
  const recovered = await orchestration.submitMessage("owner-a", created.id, input);
  assert.equal(recovered.snapshot.responseId, "resp_recovery");
  assert.equal(createCalls, 1);
  assert.equal(recovered.conversation.messages[0].deliveryStatus, "accepted");
});

test("clarifications are validated, answered with the same response ID, and safely retried", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const conversations = new ConversationService(temporary.store);
  const created = await conversations.create("owner-a");
  let currentResponse: AgentResponseView = responseFixture({
    id: "resp_question",
    status: "in_progress",
    phase: "waiting_for_input",
    pendingInputs: [clarification],
  });
  let answerCalls = 0;
  let capturedAnswer: unknown;
  let capturedKey: string | undefined;
  const agent = {
    responses: {
      create: async () => currentResponse,
      retrieve: async () => currentResponse,
      answer: async (responseId: string, answer: unknown, options: { idempotencyKey?: string }) => {
        assert.equal(responseId, "resp_question");
        answerCalls += 1;
        capturedAnswer = answer;
        capturedKey = options.idempotencyKey;
        currentResponse = responseFixture({
          id: "resp_question",
          status: "completed",
          phase: "finished",
          outputText: "Portrait selected",
          artifacts: [imageArtifact],
        });
        return currentResponse;
      },
    },
  } as unknown as AgentClient;
  const orchestration = new AgentOrchestrationService(temporary.store, () => agent);
  await orchestration.submitMessage("owner-a", created.id, {
    commandId: "command-question",
    content: "Create an Instagram ad",
    refineArtifactId: null,
  });

  await assert.rejects(
    orchestration.submitMessage("owner-a", created.id, {
      commandId: "command-while-waiting",
      content: "Ignore the question and generate something else",
      refineArtifactId: null,
    }),
    (error: unknown) => {
      assert.equal((error as HttpError).code, "INPUT_PENDING");
      return true;
    },
  );

  await assert.rejects(
    orchestration.answerInput("owner-a", "resp_question", {
      commandId: "answer-invalid",
      inputRequestId: "input_1",
      answer: {
        kind: "answers",
        answers: [{ questionId: "question_1", selectedOptionIds: ["not-an-option"] }],
      },
    }),
    (error: unknown) => {
      assert.equal((error as HttpError).status, 400);
      return true;
    },
  );
  assert.equal(answerCalls, 0);

  const answer = {
    commandId: "answer-valid",
    inputRequestId: "input_1",
    answer: {
      kind: "answers" as const,
      answers: [{ questionId: "question_1", selectedOptionIds: ["option_1"] }],
    },
  };
  const answered = await orchestration.answerInput("owner-a", "resp_question", answer);
  assert.equal(answered.snapshot.status, "completed");
  assert.equal(answerCalls, 1);
  assert.equal(capturedKey, "answer-valid");
  assert.deepEqual(capturedAnswer, {
    input_request_id: "input_1",
    answer: {
      kind: "answers",
      answers: [{ question_id: "question_1", selected_option_ids: ["option_1"] }],
    },
  });

  await orchestration.answerInput("owner-a", "resp_question", answer);
  assert.equal(answerCalls, 1, "An accepted answer retry must only re-read the response");
});

test("cancellation recovery preserves the saved idempotency key across browser command IDs", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const conversations = new ConversationService(temporary.store);
  const created = await conversations.create("owner-a");
  let currentResponse = responseFixture({ id: "resp_cancel", status: "in_progress" });
  let cancelCalls = 0;
  let failNextCancel = true;
  const idempotencyKeys: string[] = [];
  const agent = {
    responses: {
      create: async () => currentResponse,
      retrieve: async () => currentResponse,
      cancel: async (_responseId: string, options: { idempotencyKey?: string }) => {
        cancelCalls += 1;
        idempotencyKeys.push(options.idempotencyKey ?? "");
        if (failNextCancel) {
          failNextCancel = false;
          throw new Error("Simulated uncertain cancellation failure");
        }
        currentResponse = responseFixture({
          id: "resp_cancel",
          status: "cancelled",
          phase: "finished",
        });
        return currentResponse;
      },
    },
  } as unknown as AgentClient;
  const orchestration = new AgentOrchestrationService(temporary.store, () => agent);
  await orchestration.submitMessage("owner-a", created.id, {
    commandId: "command-cancel-message",
    content: "Generate an image to cancel",
    refineArtifactId: null,
  });

  await assert.rejects(
    orchestration.cancelResponse("owner-a", "resp_cancel", "command-cancel-original"),
  );
  const recovered = await orchestration.cancelResponse(
    "owner-a",
    "resp_cancel",
    "command-cancel-after-reload",
  );
  assert.equal(recovered.snapshot.status, "cancelled");
  assert.equal(cancelCalls, 2);
  assert.deepEqual(idempotencyKeys, ["command-cancel-original", "command-cancel-original"]);

  await orchestration.cancelResponse("owner-a", "resp_cancel", "command-cancel-third");
  assert.equal(cancelCalls, 2, "An accepted cancellation must only be observed again");
});
