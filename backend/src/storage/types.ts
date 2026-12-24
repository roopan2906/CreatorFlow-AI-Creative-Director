import type {
  AgentFailureView,
  ArtifactView,
  ConversationMessage,
  WorkspaceSettings,
} from "@creatorflow/shared";
import type { AgentAnswer, AgentRequest } from "@fal-ai/client";

export interface StoredConversation {
  id: string;
  ownerId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  falConversationId: string | null;
  activeResponseId: string | null;
  messages: ConversationMessage[];
  artifacts: ArtifactView[];
}

interface StoredCommandBase {
  id: string;
  ownerId: string;
  conversationId: string;
  commandId: string;
  clientFingerprint: string;
  idempotencyKey: string;
  status: "submitting" | "accepted" | "failed";
  responseId: string | null;
  error: AgentFailureView | null;
  createdAt: string;
  updatedAt: string;
}

export type MessageCommand = StoredCommandBase & {
  kind: "message";
  sdkRequest: AgentRequest;
};

export type AnswerCommand = StoredCommandBase & {
  kind: "answer";
  inputRequestId: string;
  sdkRequest: {
    input_request_id: string;
    answer: AgentAnswer;
  };
};

export type CancelCommand = StoredCommandBase & {
  kind: "cancel";
  sdkRequest: null;
};

export type StoredCommand = MessageCommand | AnswerCommand | CancelCommand;

export interface DatabaseData {
  version: 1;
  conversations: StoredConversation[];
  commands: StoredCommand[];
  settings: Record<string, WorkspaceSettings>;
}

export interface ConversationStore {
  read<T>(reader: (data: DatabaseData) => T): Promise<T>;
  transaction<T>(mutation: (data: DatabaseData) => T | Promise<T>): Promise<T>;
}
