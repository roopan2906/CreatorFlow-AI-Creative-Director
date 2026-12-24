import { useEffect, useRef, useState } from "react";
import type { AnswerSubmissionView, ArtifactView, ConversationMessage } from "@creatorflow/shared";
import { ChatMessage } from "./ChatMessage";

interface ChatThreadProps {
  messages: ConversationMessage[];
  artifacts: ArtifactView[];
  reconnecting: boolean;
  cancelling: boolean;
  answering: boolean;
  onAnswer: (responseId: string, input: AnswerSubmissionView) => Promise<boolean>;
  onCancel: (responseId: string) => Promise<boolean>;
  onRetryMessage: (message: ConversationMessage) => Promise<boolean>;
  onRetryAnswer: (responseId: string, inputRequestId: string) => Promise<boolean>;
  onRefreshArtifact: (artifactId: string) => Promise<ArtifactView>;
}

export function ChatThread({
  messages,
  artifacts,
  reconnecting,
  cancelling,
  answering,
  onAnswer,
  onCancel,
  onRetryMessage,
  onRetryAnswer,
  onRefreshArtifact,
}: ChatThreadProps) {
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const latestResponse = [...messages].reverse().find((message) => message.response)?.response;
  const latestSequence = latestResponse?.sequenceNumber ?? 0;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, latestSequence]);

  const retryMessage = async (message: ConversationMessage) => {
    setRetryingId(message.id);
    try {
      return await onRetryMessage(message);
    } finally {
      setRetryingId(null);
    }
  };

  const retryAnswer = async (responseId: string, inputRequestId: string) => {
    setRetryingId(`${responseId}-${inputRequestId}`);
    try {
      return await onRetryAnswer(responseId, inputRequestId);
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-5 py-8 sm:px-8 lg:px-12">
      {messages.map((message) => (
        <ChatMessage
          key={message.id}
          message={message}
          artifacts={artifacts}
          reconnecting={reconnecting}
          cancelling={cancelling}
          answering={answering}
          onAnswer={onAnswer}
          onCancel={onCancel}
          onRetryMessage={retryMessage}
          onRetryAnswer={retryAnswer}
          onRefreshArtifact={onRefreshArtifact}
          retrying={
            retryingId === message.id ||
            retryingId === `${message.responseId}-${message.answerRequest?.inputRequestId}`
          }
        />
      ))}
      <div ref={endRef} aria-hidden="true" />
    </div>
  );
}
