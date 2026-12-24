export const MAX_PROMPT_LENGTH = 8_000;

export type AgentStatus =
  "queued" | "in_progress" | "completed" | "incomplete" | "failed" | "cancelled";

export type AgentPhase = "queued" | "running" | "waiting_for_input" | "cancelling" | "finished";

export type AgentOperationStatus = "queued" | "in_progress" | "completed" | "failed" | "cancelled";

export interface AgentFailureView {
  code: string;
  message: string;
}

export interface AgentFileView {
  role: string;
  url: string;
  mimeType: string;
  urlExpiresAt: string | null;
}

export interface AgentArtifactView {
  id: string;
  kind: string;
  mediaType: "image" | "video" | "audio" | "3d" | null;
  revision: 1;
  producedBy: string | null;
  files: AgentFileView[];
  metadata: Record<string, unknown> | null;
}

export interface AgentOperationView {
  id: string;
  kind: string;
  name: string;
  status: AgentOperationStatus;
  parentId: string | null;
  artifactIds: string[];
  error: AgentFailureView | null;
  progress: {
    completed: number;
    total: number | null;
    message: string | null;
  } | null;
}

export interface AgentQuestionView {
  id: string;
  text: string;
  multiple: boolean;
  allowText: boolean;
  options: Array<{
    id: string;
    label: string;
    description: string | null;
  }>;
}

interface PendingInputBase {
  id: string;
  status: "pending" | "answered" | "rejected" | "expired" | "cancelled";
  prompt: string;
  expiresAt: string | null;
}

export type PendingInputView = PendingInputBase &
  (
    | {
        kind: "clarification";
        questions: AgentQuestionView[];
      }
    | {
        kind: "approval";
        target: {
          itemId: string;
          revision: number;
        };
        acceptedAnswers: Array<"approve" | "reject">;
      }
  );

export interface AgentSnapshotView {
  responseId: string;
  conversationId: string;
  status: AgentStatus;
  phase: AgentPhase;
  sequenceNumber: number;
  outputText: string;
  operations: AgentOperationView[];
  artifacts: AgentArtifactView[];
  finalArtifactIds: string[];
  pendingInputs: PendingInputView[];
  pendingSubmission: {
    inputRequestId: string;
    action: "retry_input";
    error: AgentFailureView;
  } | null;
  error: AgentFailureView | null;
}

export interface CreativeDirection {
  contentType: string | null;
  subject: string | null;
  visualStyle: string | null;
  colourDirection: string | null;
  mood: string | null;
  aspectRatio: string | null;
  targetPlatform: string | null;
}

export type AnswerView =
  | {
      kind: "answers";
      answers: Array<{
        questionId: string;
        selectedOptionIds: string[];
        text?: string;
      }>;
    }
  | {
      kind: "approval";
      decision: "approve" | "reject";
    };

export interface AnswerRequestData {
  inputRequestId: string;
  answer: AnswerView;
}

export interface AnswerSubmissionView extends AnswerRequestData {
  commandId: string;
}

export type DeliveryStatus = "sending" | "accepted" | "failed";

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  updatedAt: string;
  responseId: string | null;
  commandId: string | null;
  artifactIds: string[];
  referenceArtifactIds: string[];
  creativeDirection: CreativeDirection | null;
  response: AgentSnapshotView | null;
  deliveryStatus: DeliveryStatus;
  deliveryError: string | null;
  refineArtifactId: string | null;
  answerRequest: AnswerRequestData | null;
}

export interface ArtifactView extends AgentArtifactView {
  conversationId: string;
  responseId: string;
  createdAt: string;
  updatedAt: string;
}

export type MediaUrlState = "valid" | "expired" | "invalid";

export function getMediaUrlState(
  file: Pick<AgentFileView, "url" | "urlExpiresAt">,
  now = Date.now(),
): MediaUrlState {
  try {
    const url = new URL(file.url);
    if (url.protocol !== "https:") {
      return "invalid";
    }
  } catch {
    return "invalid";
  }

  if (file.urlExpiresAt) {
    const expiry = Date.parse(file.urlExpiresAt);
    if (Number.isFinite(expiry) && expiry <= now) {
      return "expired";
    }
  }
  return "valid";
}

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  falConversationId: string | null;
  activeResponseId: string | null;
  messageCount: number;
  artifactCount: number;
  lastMessagePreview: string | null;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ConversationMessage[];
  artifacts: ArtifactView[];
}

export type AspectRatioSetting = "auto" | "1:1" | "16:9" | "9:16" | "4:3" | "3:4";

export interface WorkspaceSettings {
  defaultAspectRatio: AspectRatioSetting;
  creativeDirection: boolean;
  reduceMotion: boolean;
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  defaultAspectRatio: "auto",
  creativeDirection: true,
  reduceMotion: false,
};

export interface SubmitMessageView {
  commandId: string;
  content: string;
  refineArtifactId: string | null;
}

export interface SubmitMessageResult {
  conversation: ConversationDetail;
  snapshot: AgentSnapshotView;
}

export type ResponseResult = SubmitMessageResult;

export interface ApiErrorView {
  error: {
    code: string;
    message: string;
    status?: number;
    responseId?: string;
    commandId?: string;
  };
}

export interface HealthResponse {
  status: "ok";
}

export function isTerminalAgentStatus(status: AgentStatus): boolean {
  return ["completed", "incomplete", "failed", "cancelled"].includes(status);
}

export function isSnapshotStopped(snapshot: AgentSnapshotView): boolean {
  return (
    isTerminalAgentStatus(snapshot.status) ||
    snapshot.phase === "waiting_for_input" ||
    snapshot.pendingInputs.length > 0 ||
    snapshot.pendingSubmission !== null
  );
}
