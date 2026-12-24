import type { ConversationDetail, ConversationSummary } from "@creatorflow/shared";
import type { StoredConversation } from "./types.js";

function summaryFields(conversation: StoredConversation): ConversationSummary {
  const lastMessage = conversation.messages.at(-1);
  const lastMessagePreview = lastMessage
    ? lastMessage.content.trim().slice(0, 160) ||
      (lastMessage.artifactIds.length > 0 ? "Generated media" : "Agent response")
    : null;

  return {
    id: conversation.id,
    title: conversation.title,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    falConversationId: conversation.falConversationId,
    activeResponseId: conversation.activeResponseId,
    messageCount: conversation.messages.length,
    artifactCount: conversation.artifacts.length,
    lastMessagePreview,
  };
}

export function toConversationSummary(conversation: StoredConversation): ConversationSummary {
  return summaryFields(conversation);
}

export function toConversationDetail(conversation: StoredConversation): ConversationDetail {
  return {
    ...summaryFields(conversation),
    messages: conversation.messages,
    artifacts: conversation.artifacts,
  };
}
