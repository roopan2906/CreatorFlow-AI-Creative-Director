import { useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { Alert, Button, EmptyState, LoadingState } from "../components/common";
import { ChatThread } from "../components/chat/ChatThread";
import { PromptComposer, type PromptComposerHandle } from "../components/chat/PromptComposer";
import { Welcome } from "../components/chat/Welcome";
import type { useConversation } from "../hooks/useConversation";
import { getMediaUrlState } from "../utils/media";

type ConversationController = ReturnType<typeof useConversation>;

export function ConversationPage({ controller }: { controller: ConversationController }) {
  const composerRef = useRef<PromptComposerHandle>(null);
  const { conversation, loading, error } = controller;
  const activeResponse = useMemo(
    () =>
      conversation
        ? ([...conversation.messages].reverse().find((message) => message.response)?.response ??
          null)
        : null,
    [conversation],
  );

  if (loading && !conversation) {
    return <LoadingState label="Loading conversation…" />;
  }

  if (!conversation) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <EmptyState
          icon={MessageSquare}
          title="Conversation unavailable"
          description={error ?? "This conversation does not exist in the current guest workspace."}
          action={
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => void controller.refresh()}>
                Try again
              </Button>
              <Link to="/">
                <Button>Start a new chat</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (conversation.messages.length === 0) {
    return (
      <Welcome
        onSend={controller.sendMessage}
        isSending={controller.sending}
        error={error}
        onDismissError={controller.dismissError}
      />
    );
  }

  const pendingInput = activeResponse?.pendingInputs.length ?? 0;
  const savedSubmission = activeResponse?.pendingSubmission;
  const generationActive =
    activeResponse?.status === "queued" || activeResponse?.status === "in_progress";
  const blockedReason = generationActive
    ? controller.reconnecting
      ? "Reconnecting to the active response. You can send after it reconnects or finishes."
      : "Wait for this response to finish, answer its input request, or cancel it."
    : pendingInput > 0
      ? "Answer the agent’s pending question below before starting another request."
      : savedSubmission
        ? "Retry the saved answer below before starting another request."
        : conversation.messages.some((message) => message.deliveryStatus === "sending")
          ? "Resume the saved request shown in the thread before starting another."
          : null;
  const referenceArtifact =
    [...conversation.artifacts]
      .reverse()
      .find(
        (artifact) =>
          artifact.mediaType === "image" &&
          artifact.files.some(
            (file) => file.mimeType.startsWith("image/") && getMediaUrlState(file) === "valid",
          ),
      ) ?? null;

  return (
    <div className="flex min-h-screen flex-col lg:min-h-screen">
      <header className="sticky top-16 z-20 border-b border-zinc-800/70 bg-[#101012]/95 px-5 py-4 backdrop-blur sm:px-8 lg:top-0 lg:px-12">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-zinc-200">{conversation.title}</h1>
            <p className="mt-1 text-xs text-ink-subtle">
              {controller.reconnecting
                ? "Reconnecting to agent…"
                : generationActive
                  ? "Creative agent is working"
                  : pendingInput > 0 || savedSubmission
                    ? "Agent waiting for input"
                    : "Creative conversation"}
            </p>
          </div>
          {error ? (
            <Button
              variant="ghost"
              className="min-h-8 px-3 py-1 text-xs"
              onClick={controller.reconnect}
            >
              Reconnect
            </Button>
          ) : null}
        </div>
      </header>

      {error ? (
        <div className="mx-auto w-full max-w-5xl px-5 pt-5 sm:px-8 lg:px-12">
          <Alert
            variant="error"
            onDismiss={controller.dismissError}
            onRetry={controller.reconnect}
            retryLabel="Reconnect"
          >
            {error}
          </Alert>
        </div>
      ) : null}

      <div className="flex-1">
        <ChatThread
          messages={conversation.messages}
          artifacts={conversation.artifacts}
          reconnecting={controller.reconnecting}
          cancelling={controller.cancelling}
          answering={controller.answering}
          onAnswer={controller.answerInput}
          onCancel={controller.cancelResponse}
          onRetryMessage={controller.retryMessage}
          onRetryAnswer={controller.retryAnswer}
          onRefreshArtifact={controller.refreshArtifact}
        />
      </div>

      <div className="sticky bottom-0 z-10 border-t border-zinc-800/70 bg-[#101012]/95 px-5 py-4 backdrop-blur sm:px-8 lg:px-12">
        <div className="mx-auto max-w-4xl">
          <PromptComposer
            ref={composerRef}
            onSend={controller.sendMessage}
            isSending={controller.sending}
            disabled={controller.answering || controller.cancelling}
            blockedReason={blockedReason}
            referenceArtifact={referenceArtifact}
          />
        </div>
      </div>
    </div>
  );
}
