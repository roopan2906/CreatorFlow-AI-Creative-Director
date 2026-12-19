import { resolve } from "node:path";
import { JsonFileConversationRepository } from "./json-file-repository.js";

export const conversationStore = new JsonFileConversationRepository(
  process.env.CREATORFLOW_DATA_FILE ? resolve(process.env.CREATORFLOW_DATA_FILE) : undefined,
);

export * from "./types.js";
