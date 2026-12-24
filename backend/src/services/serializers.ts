import type {
  AgentArtifactView,
  AgentOperationView,
  AgentSnapshotView,
  AnswerView,
  CreativeDirection,
  PendingInputView,
} from "@creatorflow/shared";
import type {
  AgentAnswer,
  AgentArtifact,
  AgentInputRequest,
  AgentOperation,
  AgentResponseView,
} from "@fal-ai/client";

export function serializeArtifact(artifact: AgentArtifact): AgentArtifactView {
  return {
    id: artifact.id,
    kind: artifact.kind,
    mediaType: artifact.media_type ?? null,
    revision: artifact.revision,
    producedBy: artifact.produced_by ?? null,
    files: (artifact.files ?? []).map((file) => ({
      role: file.role,
      url: file.url,
      mimeType: file.mime_type,
      urlExpiresAt: file.url_expires_at ?? null,
    })),
    metadata: artifact.metadata ?? null,
  };
}

function serializeOperation(operation: AgentOperation): AgentOperationView {
  return {
    id: operation.id,
    kind: operation.kind,
    name: operation.name,
    status: operation.status,
    parentId: operation.parent_id ?? null,
    artifactIds: operation.artifact_ids,
    error: operation.error,
    progress: operation.progress
      ? {
          completed: operation.progress.completed,
          total: operation.progress.total ?? null,
          message: operation.progress.message ?? null,
        }
      : null,
  };
}

function serializePendingInput(input: AgentInputRequest): PendingInputView {
  const base = {
    id: input.id,
    status: input.status,
    prompt: input.prompt,
    expiresAt: input.expires_at ?? null,
  };

  if (input.kind === "clarification") {
    return {
      ...base,
      kind: "clarification",
      questions: input.questions.map((question) => ({
        id: question.id,
        text: question.text,
        multiple: question.multiple,
        allowText: question.allow_text,
        options: question.options.map((option) => ({
          id: option.id,
          label: option.label,
          description: option.description ?? null,
        })),
      })),
    };
  }

  return {
    ...base,
    kind: "approval",
    target: {
      itemId: input.target.item_id,
      revision: input.target.revision,
    },
    acceptedAnswers: input.accepted_answers,
  };
}

export function serializeSnapshot(response: AgentResponseView): AgentSnapshotView {
  const operations = response.output.filter(
    (item): item is AgentOperation => item.type === "fal.operation",
  );

  return {
    responseId: response.id,
    conversationId: response.fal.conversation_id,
    status: response.status,
    phase: response.fal.phase,
    sequenceNumber: response.fal.sequence_number,
    outputText: response.output_text,
    operations: operations.map(serializeOperation),
    artifacts: response.artifacts.map(serializeArtifact),
    finalArtifactIds: response.fal.final_artifact_ids,
    pendingInputs: response.pending_inputs.map(serializePendingInput),
    pendingSubmission: response.fal.pending_submission
      ? {
          inputRequestId: response.fal.pending_submission.input_request_id,
          action: response.fal.pending_submission.action,
          error: response.fal.pending_submission.error,
        }
      : null,
    error: response.error,
  };
}

const DIRECTION_PATTERN = /<creatorflow_direction>\s*([\s\S]*?)\s*<\/creatorflow_direction>/i;
const DIRECTION_FIELDS = {
  content_type: "contentType",
  subject: "subject",
  visual_style: "visualStyle",
  colour_direction: "colourDirection",
  mood: "mood",
  aspect_ratio: "aspectRatio",
  target_platform: "targetPlatform",
} as const;

function emptyDirection(): CreativeDirection {
  return {
    contentType: null,
    subject: null,
    visualStyle: null,
    colourDirection: null,
    mood: null,
    aspectRatio: null,
    targetPlatform: null,
  };
}

/** Parse only validated agent-provided JSON; never supply missing values locally. */
export function extractCreativeDirection(outputText: string): {
  content: string;
  direction: CreativeDirection | null;
} {
  const match = DIRECTION_PATTERN.exec(outputText);
  if (!match) {
    return { content: outputText, direction: null };
  }

  const content = outputText.replace(DIRECTION_PATTERN, "").trim();

  try {
    const parsed = JSON.parse(match[1]) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { content, direction: null };
    }

    const direction = emptyDirection();
    for (const [sourceKey, targetKey] of Object.entries(DIRECTION_FIELDS)) {
      const value = parsed[sourceKey];
      if (value === null || value === undefined) {
        continue;
      }
      if (typeof value !== "string" || !value.trim() || value.length > 500) {
        return { content, direction: null };
      }
      direction[targetKey] = value.trim();
    }

    return { content, direction };
  } catch {
    return { content, direction: null };
  }
}

export function toSdkAnswer(answer: AnswerView): AgentAnswer {
  if (answer.kind === "approval") {
    return answer;
  }

  return {
    kind: "answers",
    answers: answer.answers.map((item) => ({
      question_id: item.questionId,
      selected_option_ids: item.selectedOptionIds,
      ...(item.text !== undefined ? { text: item.text } : {}),
    })),
  };
}
