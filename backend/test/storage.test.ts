import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import test from "node:test";
import { ConversationService } from "../src/services/conversation.service.js";
import { JsonFileConversationRepository } from "../src/storage/json-file-repository.js";
import { createTemporaryStore } from "./helpers.js";

test("local conversations and settings persist across repository restarts", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const service = new ConversationService(temporary.store);
  const created = await service.create("owner-a", "Brand ideas");
  await service.updateSettings("owner-a", {
    defaultAspectRatio: "9:16",
    creativeDirection: false,
    reduceMotion: true,
  });

  const restartedStore = new JsonFileConversationRepository(temporary.filePath);
  const restartedService = new ConversationService(restartedStore);
  assert.equal((await restartedService.list("owner-a")).length, 1);
  assert.equal((await restartedService.get("owner-a", created.id)).title, "Brand ideas");
  assert.deepEqual(await restartedService.getSettings("owner-a"), {
    defaultAspectRatio: "9:16",
    creativeDirection: false,
    reduceMotion: true,
  });
  assert.deepEqual(await readdir(temporary.directory), ["creatorflow.json"]);
});

test("conversation reads are isolated by guest owner", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const service = new ConversationService(temporary.store);
  const created = await service.create("owner-a");
  await service.create("owner-b");

  assert.equal((await service.list("owner-a")).length, 1);
  assert.equal((await service.list("owner-b")).length, 1);
  await assert.rejects(service.get("owner-b", created.id), { status: 404 });
});
