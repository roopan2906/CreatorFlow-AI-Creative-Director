import type { AnswerSubmissionView, ArtifactView, ConversationMessage } from "@creatorflow/shared";
import { Bot, Image, RotateCcw, User } from "lucide-react";
import { Button } from "../common";
import { ArtifactCard } from "../media/ArtifactCard";
import { CreativeDirectionCard } from "./CreativeDirectionCard";
import { GenerationStatus } from "./GenerationStatus";
import { PendingInputForm } from "./PendingInputForm";

interface ChatMessageProps {
  message: ConversationMessage;
  artifacts: ArtifactView[];
  reconnecting: boolean;
  cancelling: boolean;
  answering: boolean;
  onAnswer: (responseId: string, input: AnswerSubmissionView) => Promise<boolean>;
  onCancel: (responseId: string) => Promise<boolean>;
  onRetryMessage: (message: ConversationMessage) => Promise<boolean>;
  onRetryAnswer: (responseId: string, inputRequestId: string) => Promise<boolean>;
  onRefreshArtifact: (artifactId: string) => Promise<ArtifactView>;
  retrying: boolean;
}

export function ChatMessage({
  message,
  artifacts,
  reconnecting,
  cancelling,
  answering,
  onAnswer,
  onCancel,
  onRetryMessage,
  onRetryAnswer,
  onRefreshArtifact,
  retrying,
}: ChatMessageProps) {
  const isUser = message.role === "user";
  const response = message.response;
  const referencedArtifact = message.refineArtifactId
    ? artifacts.find((artifact) => artifact.id === message.refineArtifactId)
    : null;
  const failed = message.deliveryStatus === "failed";
  const responseArtifacts = response?.artifacts ?? [];
  const responseId = message.responseId ?? response?.responseId ?? null;

  return (
    <article
      className={`flex gap-3 sm:gap-4 ${isUser ? "flex-row-reverse" : ""}`}
      aria-label={isUser ? "Your message" : "Agent response"}
    >
      <div
        className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-xl border ${isUser ? "border-zinc-700 bg-zinc-800 text-zinc-300" : "border-violet-900/70 bg-violet-950/40 text-violet-300"}`}
        aria-hidden="true"
      >
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>

      <div className={`min-w-0 flex-1 space-y-4 ${isUser ? "max-w-2xl" : "max-w-4xl"}`}>
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap ${isUser ? "ml-auto rounded-tr-md bg-zinc-800/80 text-zinc-100" : "rounded-tl-md bg-transparent px-0 py-0 text-zinc-300"}`}
        >
          {message.content || (isUser ? "" : "The agent returned no text for this response.")}
        </div>

        {referencedArtifact ? (
          <div className="flex items-center gap-2 text-xs text-ink-subtle">
            <Image className="size-3.5 text-violet-400" aria-hidden="true" />
            Reference: generated {referencedArtifact.mediaType ?? referencedArtifact.kind}
          </div>
        ) : null}

        {message.deliveryStatus === "sending" ? (
          <div className="rounded-xl border border-amber-900/60 bg-amber-950/20 p-3">
            <p className="text-xs leading-5 text-amber-200" role="status">
              Submission is not confirmed. It may still be running remotely; resume uses the same
              saved command to check or retry it safely.
            </p>
            {message.commandId ? (
              <Button
                variant="secondary"
                className="mt-3 min-h-8 px-3 py-1 text-xs"
                isLoading={retrying}
                onClick={() => void onRetryMessage(message)}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                {message.answerRequest ? "Resume saved answer" : "Resume saved request"}
              </Button>
            ) : null}
          </div>
        ) : null}

        {failed ? (
          <div className="rounded-xl border border-red-900/60 bg-red-950/20 p-3">
            <p className="text-xs leading-5 text-red-200">
              {message.deliveryError ?? "This request was not confirmed as complete."}
            </p>
            {message.commandId ? (
              <Button
                variant="secondary"
                className="mt-3 min-h-8 px-3 py-1 text-xs"
                isLoading={retrying}
                onClick={() => void onRetryMessage(message)}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                {message.answerRequest ? "Retry saved answer" : "Resume request"}
              </Button>
            ) : null}
          </div>
        ) : null}

        {response && responseId ? (
          <>
            <GenerationStatus
              snapshot={response}
              reconnecting={reconnecting}
              cancelling={cancelling}
              onCancel={
                response.status === "queued" || response.status === "in_progress"
                  ? () => void onCancel(responseId)
                  : undefined
              }
            />

            {response.pendingSubmission ? (
              <div className="rounded-xl border border-amber-900/60 bg-amber-950/20 p-4">
                <p className="text-sm leading-6 text-amber-200">
                  {response.pendingSubmission.error.message}
                </p>
                <p className="mt-2 text-xs leading-5 text-amber-200/70">
                  The exact saved answer can be retried. Observation alone will not submit it again.
                </p>
                <Button
                  variant="secondary"
                  className="mt-3"
                  isLoading={answering || retrying}
                  onClick={() =>
                    void onRetryAnswer(responseId, response.pendingSubmission?.inputRequestId ?? "")
                  }
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Retry saved answer
                </Button>
              </div>
            ) : null}

            {response.pendingInputs
              .filter((input) => input.id !== response.pendingSubmission?.inputRequestId)
              .map((input) => (
                <PendingInputForm
                  key={`${response.responseId}-${input.id}`}
                  responseId={responseId}
                  input={input}
                  isAnswering={answering}
                  onAnswer={onAnswer}
                />
              ))}

            <CreativeDirectionCard direction={message.creativeDirection} />

            {responseArtifacts.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {responseArtifacts.map((artifact) => (
                  <ArtifactCard
                    key={artifact.id}
                    artifact={artifact}
                    onRefresh={onRefreshArtifact}
                  />
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </article>
  );
}
