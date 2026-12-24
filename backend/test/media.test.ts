import assert from "node:assert/strict";
import test from "node:test";
import type { AgentArtifact, AgentClient } from "@fal-ai/client";
import type { ArtifactView } from "@creatorflow/shared";
import { HttpError } from "../src/middleware/http-error.js";
import { MediaService } from "../src/services/media.service.js";
import { ConversationService } from "../src/services/conversation.service.js";
import { createTemporaryStore } from "./helpers.js";

function artifactWithUrl(url: string): AgentArtifact {
  return {
    id: "artifact_media",
    type: "fal.artifact",
    kind: "media",
    media_type: "image",
    revision: 1,
    files: [{ role: "generated", url, mime_type: "image/png" }],
  };
}

async function seedArtifact(store: Awaited<ReturnType<typeof createTemporaryStore>>["store"]) {
  const conversations = new ConversationService(store);
  const conversation = await conversations.create("owner-a");
  const stored: ArtifactView = {
    id: "artifact_media",
    kind: "media",
    mediaType: "image",
    revision: 1,
    producedBy: null,
    files: [
      {
        role: "generated",
        url: "https://media.example/expired.png",
        mimeType: "image/png",
        urlExpiresAt: "2000-01-01T00:00:00.000Z",
      },
    ],
    metadata: null,
    conversationId: conversation.id,
    responseId: "resp_media",
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
  await store.transaction((data) => {
    const owned = data.conversations.find((item) => item.id === conversation.id);
    assert.ok(owned);
    owned.artifacts.push(stored);
  });
  return conversations;
}

test("media refresh replaces expired URLs in persisted conversation artifacts", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const conversations = await seedArtifact(temporary.store);
  let retrievedRevision: number | undefined;
  const agent = {
    artifacts: {
      retrieve: async (_id: string, options: { revision?: number }) => {
        retrievedRevision = options.revision;
        return artifactWithUrl("https://media.example/fresh.png");
      },
    },
  } as unknown as AgentClient;
  const media = new MediaService(temporary.store, () => agent);

  const refreshed = await media.refresh("owner-a", "artifact_media");
  assert.equal(refreshed.files[0].url, "https://media.example/fresh.png");
  assert.equal(retrievedRevision, 1);
  const persisted = await conversations.get("owner-a", refreshed.conversationId);
  assert.equal(persisted.artifacts[0].files[0].url, "https://media.example/fresh.png");

  await assert.rejects(media.refresh("owner-b", "artifact_media"), (error: unknown) => {
    assert.equal((error as HttpError).status, 404);
    return true;
  });
});

test("media download streams the refreshed HTTPS file with a safe filename", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  await seedArtifact(temporary.store);
  const agent = {
    artifacts: {
      retrieve: async () => artifactWithUrl("https://media.example/download.png"),
    },
  } as unknown as AgentClient;
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    async (input: string | URL | Request) => {
      assert.equal(String(input), "https://media.example/download.png");
      return new Response(bytes, {
        status: 200,
        headers: { "Content-Type": "image/png", "Content-Length": String(bytes.byteLength) },
      });
    },
  );
  const media = new MediaService(temporary.store, () => agent);

  const download = await media.download("owner-a", "artifact_media", 0);
  assert.deepEqual([...download.bytes], [1, 2, 3, 4]);
  assert.equal(download.filename, "creatorflow-artifact_media.png");
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("media download rejects insecure URLs and files over 25 MB", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  await seedArtifact(temporary.store);
  let url = "http://media.example/insecure.png";
  const agent = {
    artifacts: { retrieve: async () => artifactWithUrl(url) },
  } as unknown as AgentClient;
  const fetchMock = context.mock.method(globalThis, "fetch", async () => {
    return new Response(null, {
      status: 200,
      headers: { "Content-Length": String(25 * 1024 * 1024 + 1) },
    });
  });
  const media = new MediaService(temporary.store, () => agent);

  await assert.rejects(media.download("owner-a", "artifact_media", 0), (error: unknown) => {
    assert.equal((error as HttpError).code, "MEDIA_URL_INVALID");
    return true;
  });
  assert.equal(fetchMock.mock.callCount(), 0);

  url = "not a valid URL";
  await assert.rejects(media.download("owner-a", "artifact_media", 0), (error: unknown) => {
    assert.equal((error as HttpError).code, "MEDIA_URL_INVALID");
    return true;
  });
  assert.equal(fetchMock.mock.callCount(), 0);

  url = "https://media.example/too-large.png";
  await assert.rejects(media.download("owner-a", "artifact_media", 0), (error: unknown) => {
    assert.equal((error as HttpError).status, 413);
    assert.equal((error as HttpError).code, "MEDIA_TOO_LARGE");
    return true;
  });
  assert.equal(fetchMock.mock.callCount(), 1);
});
