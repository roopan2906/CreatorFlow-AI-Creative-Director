import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type {
  AnswerSubmissionView,
  ArtifactView,
  ConversationDetail,
  ConversationMessage,
} from "@creatorflow/shared";
import { api, getErrorMessage, subscribeToResponse } from "../services/api";

export function useConversation(
  conversationId: string | undefined,
  onConversationChanged: () => void,
) {
  const navigate = useNavigate();
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(conversationId));
  const [sending, setSending] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const cancelCommands = useRef<Map<string, string>>(new Map());

  const refresh = useCallback(async () => {
    if (!conversationId) {
      setConversation(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const detail = await api.getConversation(conversationId);
      setConversation(detail);
      setError(null);
    } catch (refreshError) {
      setError(getErrorMessage(refreshError));
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    let active = true;
    if (!conversationId) {
      return () => {
        active = false;
      };
    }

    api
      .getConversation(conversationId)
      .then((detail) => {
        if (active) {
          setConversation(detail);
          setError(null);
        }
      })
      .catch((refreshError: unknown) => {
        if (active) {
          setError(getErrorMessage(refreshError));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [conversationId]);

  const activeResponseId = conversation?.activeResponseId ?? null;

  useEffect(() => {
    if (!conversationId || !activeResponseId) {
      return;
    }

    return subscribeToResponse(activeResponseId, {
      onOpen: () => setReconnecting(false),
      onReconnect: () => setReconnecting(true),
      onSnapshot: (result) => {
        setConversation(result.conversation);
        setError(null);
        setReconnecting(false);
        onConversationChanged();
      },
      onError: (streamError) => {
        setError(streamError.message);
        setReconnecting(false);
        onConversationChanged();
      },
    });
  }, [activeResponseId, conversationId, onConversationChanged, reconnectNonce]);

  const sendMessage = useCallback(
    async (
      content: string,
      refineArtifactId: string | null,
      commandId: string = crypto.randomUUID(),
    ): Promise<boolean> => {
      setSending(true);
      setError(null);
      let targetId = conversationId;
      let created = false;

      try {
        if (!targetId) {
          const newConversation = await api.createConversation();
          targetId = newConversation.id;
          created = true;
        }

        const result = await api.submitMessage(targetId, {
          commandId,
          content,
          refineArtifactId,
        });
        setConversation(result.conversation);
        onConversationChanged();
        if (created) {
          navigate(`/c/${targetId}`, { replace: true });
        }
        return true;
      } catch (sendError) {
        setError(getErrorMessage(sendError));
        if (targetId) {
          try {
            setConversation(await api.getConversation(targetId));
          } catch {
            // Keep the original, more useful submission error visible.
          }
          onConversationChanged();
        }
        if (created && targetId) {
          navigate(`/c/${targetId}`, { replace: true });
        }
        return false;
      } finally {
        setSending(false);
      }
    },
    [conversationId, navigate, onConversationChanged],
  );

  const answerInput = useCallback(
    async (responseId: string, input: AnswerSubmissionView): Promise<boolean> => {
      setAnswering(true);
      setError(null);
      try {
        const result = await api.answerInput(responseId, input);
        setConversation(result.conversation);
        onConversationChanged();
        return true;
      } catch (answerError) {
        setError(getErrorMessage(answerError));
        if (conversationId) {
          try {
            setConversation(await api.getConversation(conversationId));
          } catch {
            // Preserve the answer error if the refresh also fails.
          }
        }
        return false;
      } finally {
        setAnswering(false);
      }
    },
    [conversationId, onConversationChanged],
  );

  const retryAnswer = useCallback(
    async (responseId: string, inputRequestId: string): Promise<boolean> => {
      const message = conversation?.messages.find(
        (candidate) =>
          candidate.role === "user" &&
          candidate.commandId &&
          candidate.answerRequest?.inputRequestId === inputRequestId,
      );
      if (!message?.commandId || !message.answerRequest) {
        setError(
          "The saved answer could not be found. Reload the conversation before trying again.",
        );
        return false;
      }
      return answerInput(responseId, {
        commandId: message.commandId,
        ...message.answerRequest,
      });
    },
    [answerInput, conversation],
  );

  const retryMessage = useCallback(
    async (message: ConversationMessage): Promise<boolean> => {
      if (message.role !== "user" || !message.commandId) {
        return false;
      }

      if (message.answerRequest) {
        const inputRequestId = message.answerRequest.inputRequestId;
        const target = conversation?.messages.find(
          (candidate) =>
            candidate.role === "assistant" &&
            (candidate.response?.pendingInputs.some((input) => input.id === inputRequestId) ||
              candidate.response?.pendingSubmission?.inputRequestId === inputRequestId),
        );
        if (!target?.responseId) {
          setError("This answer is no longer pending. Refresh the conversation.");
          return false;
        }
        return retryAnswer(target.responseId, inputRequestId);
      }

      return sendMessage(message.content, message.refineArtifactId, message.commandId);
    },
    [conversation, retryAnswer, sendMessage],
  );

  const cancelResponse = useCallback(
    async (responseId: string): Promise<boolean> => {
      setCancelling(true);
      setError(null);
      const commandId = cancelCommands.current.get(responseId) ?? crypto.randomUUID();
      cancelCommands.current.set(responseId, commandId);
      try {
        const result = await api.cancelResponse(responseId, commandId);
        cancelCommands.current.delete(responseId);
        setConversation(result.conversation);
        onConversationChanged();
        return true;
      } catch (cancelError) {
        setError(getErrorMessage(cancelError));
        return false;
      } finally {
        setCancelling(false);
      }
    },
    [onConversationChanged],
  );

  const refreshArtifact = useCallback(async (artifactId: string): Promise<ArtifactView> => {
    const updated = await api.refreshArtifact(artifactId);
    setConversation((current) => {
      if (!current) {
        return current;
      }
      return {
        ...current,
        artifacts: current.artifacts.map((artifact) =>
          artifact.id === updated.id ? updated : artifact,
        ),
        messages: current.messages.map((message) =>
          message.response
            ? {
                ...message,
                response: {
                  ...message.response,
                  artifacts: message.response.artifacts.map((artifact) =>
                    artifact.id === updated.id ? updated : artifact,
                  ),
                },
              }
            : message,
        ),
      };
    });
    return updated;
  }, []);

  const reconnect = useCallback(() => {
    setError(null);
    if (activeResponseId) {
      setReconnectNonce((value) => value + 1);
    } else {
      void refresh();
    }
  }, [activeResponseId, refresh]);

  return {
    conversation,
    loading,
    sending,
    answering,
    cancelling,
    reconnecting,
    error,
    sendMessage,
    retryMessage,
    retryAnswer,
    answerInput,
    cancelResponse,
    refreshArtifact,
    refresh,
    reconnect,
    dismissError: () => setError(null),
  };
}
