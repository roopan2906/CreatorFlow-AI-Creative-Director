import {
  isSnapshotStopped,
  type AnswerSubmissionView,
  type ApiErrorView,
  type ArtifactView,
  type ConversationDetail,
  type ConversationSummary,
  type ResponseResult,
  type SubmitMessageView,
  type WorkspaceSettings,
} from "@creatorflow/shared";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: ApiErrorView["error"],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function errorFromPayload(payload: unknown, status: number): ApiError {
  const body = payload as ApiErrorView | null;
  return new ApiError(
    body?.error?.message ?? `Request failed with HTTP ${status}.`,
    status,
    body?.error?.code ?? "REQUEST_FAILED",
    body?.error,
  );
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(path, {
      ...init,
      headers,
      credentials: "include",
    });

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const payload: unknown = contentType.includes("application/json")
      ? await response.json()
      : null;
    if (!response.ok) {
      throw errorFromPayload(payload, response.status);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      "Cannot connect to CreatorFlow. Check that the backend is running and try again.",
      0,
      "NETWORK_ERROR",
    );
  }
}

export const api = {
  listConversations: () => apiFetch<ConversationSummary[]>("/api/conversations"),
  createConversation: () =>
    apiFetch<ConversationDetail>("/api/conversations", { method: "POST", body: "{}" }),
  getConversation: (conversationId: string) =>
    apiFetch<ConversationDetail>(`/api/conversations/${encodeURIComponent(conversationId)}`),
  clearConversations: () => apiFetch<void>("/api/conversations", { method: "DELETE" }),
  submitMessage: (conversationId: string, input: SubmitMessageView) =>
    apiFetch<ResponseResult>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  getResponse: (responseId: string) =>
    apiFetch<ResponseResult>(`/api/responses/${encodeURIComponent(responseId)}`),
  answerInput: (responseId: string, input: AnswerSubmissionView) =>
    apiFetch<ResponseResult>(`/api/responses/${encodeURIComponent(responseId)}/answers`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  cancelResponse: (responseId: string, commandId: string) =>
    apiFetch<ResponseResult>(`/api/responses/${encodeURIComponent(responseId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ commandId }),
    }),
  listArtifacts: () => apiFetch<ArtifactView[]>("/api/artifacts"),
  refreshArtifact: (artifactId: string) =>
    apiFetch<ArtifactView>(`/api/artifacts/${encodeURIComponent(artifactId)}`),
  getSettings: () => apiFetch<WorkspaceSettings>("/api/settings"),
  updateSettings: (settings: WorkspaceSettings) =>
    apiFetch<WorkspaceSettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
};

export async function downloadArtifact(
  artifactId: string,
  fileIndex: number,
): Promise<{ blob: Blob; filename: string }> {
  try {
    const response = await fetch(
      `/api/artifacts/${encodeURIComponent(artifactId)}/download?file=${fileIndex}`,
      { credentials: "include" },
    );

    if (!response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      const payload: unknown = contentType.includes("application/json")
        ? await response.json()
        : null;
      throw errorFromPayload(payload, response.status);
    }

    const disposition = response.headers.get("content-disposition") ?? "";
    const filenameMatch = /filename="?([^";]+)"?/.exec(disposition);
    const filename = filenameMatch?.[1]?.split(/[\\/]/).pop() ?? `creatorflow-${artifactId}`;
    return { blob: await response.blob(), filename };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError("The download could not be completed. Try again.", 0, "NETWORK_ERROR");
  }
}

interface ResponseStreamHandlers {
  onOpen: () => void;
  onReconnect: (attempt: number) => void;
  onSnapshot: (result: ResponseResult) => void;
  onError: (error: ApiError) => void;
}

export function subscribeToResponse(
  responseId: string,
  handlers: ResponseStreamHandlers,
): () => void {
  const source = new EventSource(`/api/responses/${encodeURIComponent(responseId)}/events`, {
    withCredentials: true,
  });
  let reconnectAttempts = 0;

  source.onopen = () => {
    reconnectAttempts = 0;
    handlers.onOpen();
  };

  source.onerror = () => {
    if (source.readyState === EventSource.CLOSED) {
      return;
    }
    reconnectAttempts += 1;
    handlers.onReconnect(reconnectAttempts);
  };

  source.addEventListener("snapshot", (event) => {
    try {
      const result = JSON.parse((event as MessageEvent<string>).data) as ResponseResult;
      handlers.onSnapshot(result);
      if (isSnapshotStopped(result.snapshot)) {
        source.close();
      }
    } catch {
      handlers.onError(
        new ApiError("The response stream returned invalid data.", 0, "PROTOCOL_ERROR"),
      );
      source.close();
    }
  });

  source.addEventListener("agent_error", (event) => {
    try {
      const payload = JSON.parse((event as MessageEvent<string>).data) as ApiErrorView;
      handlers.onError(errorFromPayload(payload, 0));
    } catch {
      handlers.onError(new ApiError("The response stream failed.", 0, "STREAM_FAILED"));
    }
    source.close();
  });

  return () => source.close();
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}
