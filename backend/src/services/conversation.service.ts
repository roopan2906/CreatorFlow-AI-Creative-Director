import { randomUUID } from "node:crypto";
import {
  DEFAULT_WORKSPACE_SETTINGS,
  type ArtifactView,
  type ConversationDetail,
  type ConversationSummary,
  type WorkspaceSettings,
} from "@creatorflow/shared";
import { HttpError } from "../middleware/http-error.js";
import { toConversationDetail, toConversationSummary } from "../storage/mappers.js";
import type { ConversationStore, StoredConversation } from "../storage/types.js";

export class ConversationService {
  constructor(private readonly store: ConversationStore) {}

  async list(ownerId: string): Promise<ConversationSummary[]> {
    return this.store.read((data) =>
      data.conversations
        .filter((conversation) => conversation.ownerId === ownerId)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map(toConversationSummary),
    );
  }

  async create(ownerId: string, title?: string): Promise<ConversationDetail> {
    return this.store.transaction((data) => {
      const now = new Date().toISOString();
      const conversation: StoredConversation = {
        id: randomUUID(),
        ownerId,
        title: title?.trim() || "New conversation",
        createdAt: now,
        updatedAt: now,
        falConversationId: null,
        activeResponseId: null,
        messages: [],
        artifacts: [],
      };

      data.conversations.push(conversation);
      return toConversationDetail(conversation);
    });
  }

  async get(ownerId: string, conversationId: string): Promise<ConversationDetail> {
    return this.store.read((data) => {
      const conversation = data.conversations.find(
        (item) => item.id === conversationId && item.ownerId === ownerId,
      );

      if (!conversation) {
        throw new HttpError(404, "CONVERSATION_NOT_FOUND", "Conversation not found.");
      }

      return toConversationDetail(conversation);
    });
  }

  async clear(ownerId: string): Promise<void> {
    await this.store.transaction((data) => {
      data.conversations = data.conversations.filter(
        (conversation) => conversation.ownerId !== ownerId,
      );
      data.commands = data.commands.filter((command) => command.ownerId !== ownerId);
    });
  }

  async listArtifacts(ownerId: string): Promise<ArtifactView[]> {
    return this.store.read((data) =>
      data.conversations
        .filter((conversation) => conversation.ownerId === ownerId)
        .flatMap((conversation) => conversation.artifacts)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    );
  }

  async getSettings(ownerId: string): Promise<WorkspaceSettings> {
    return this.store.read((data) => ({
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...data.settings[ownerId],
    }));
  }

  async updateSettings(ownerId: string, settings: WorkspaceSettings): Promise<WorkspaceSettings> {
    return this.store.transaction((data) => {
      data.settings[ownerId] = settings;
      return settings;
    });
  }
}
