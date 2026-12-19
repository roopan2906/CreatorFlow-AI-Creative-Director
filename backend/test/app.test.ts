import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import type { AgentClient, AgentResponseView } from "@fal-ai/client";
import { createApp } from "../src/app.js";
import type {
  ApiErrorView,
  ConversationDetail,
  ResponseResult,
  WorkspaceSettings,
} from "@creatorflow/shared";
import { createTemporaryStore, guestCookie, responseFixture, startTestServer } from "./helpers.js";

const jsonHeaders = { "Content-Type": "application/json" };

test("HTTP API enforces guest ownership, settings, validation, and configuration errors", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const app = createApp({
    store: temporary.store,
    disableRateLimits: true,
    frontendDist: false,
    getAgentClient: () => {
      throw new Error("FAL_KEY is not configured");
    },
  });
  const server = await startTestServer(app);
  context.after(server.close);

  const health = await fetch(`${server.baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });

  const emptyList = await fetch(`${server.baseUrl}/api/conversations`);
  assert.equal(emptyList.status, 200);
  const cookie = guestCookie(emptyList);
  assert.match(emptyList.headers.get("set-cookie") ?? "", /HttpOnly/i);
  assert.match(emptyList.headers.get("set-cookie") ?? "", /SameSite=Lax/i);
  assert.deepEqual(await emptyList.json(), []);

  const createdResponse = await fetch(`${server.baseUrl}/api/conversations`, {
    method: "POST",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: "{}",
  });
  assert.equal(createdResponse.status, 201);
  const created = (await createdResponse.json()) as ConversationDetail;

  const ownList = await fetch(`${server.baseUrl}/api/conversations`, {
    headers: { Cookie: cookie },
  });
  assert.equal(((await ownList.json()) as unknown[]).length, 1);
  const otherList = await fetch(`${server.baseUrl}/api/conversations`);
  assert.deepEqual(await otherList.json(), []);

  const settings: WorkspaceSettings = {
    defaultAspectRatio: "9:16",
    creativeDirection: false,
    reduceMotion: true,
  };
  const updatedSettings = await fetch(`${server.baseUrl}/api/settings`, {
    method: "PUT",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: JSON.stringify(settings),
  });
  assert.equal(updatedSettings.status, 200);
  assert.deepEqual(await updatedSettings.json(), settings);

  const invalidSettings = await fetch(`${server.baseUrl}/api/settings`, {
    method: "PUT",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: JSON.stringify({ ...settings, defaultAspectRatio: "4:5" }),
  });
  assert.equal(invalidSettings.status, 400);
  const invalidSettingsBody = (await invalidSettings.json()) as ApiErrorView;
  assert.equal(invalidSettingsBody.error.code, "VALIDATION_ERROR");

  const invalidMessage = await fetch(`${server.baseUrl}/api/conversations/${created.id}/messages`, {
    method: "POST",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: JSON.stringify({ commandId: "empty", content: " ", refineArtifactId: null }),
  });
  assert.equal(invalidMessage.status, 400);

  const unconfigured = await fetch(`${server.baseUrl}/api/conversations/${created.id}/messages`, {
    method: "POST",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: JSON.stringify({
      commandId: "command-http",
      content: "Generate a blue mug",
      refineArtifactId: null,
    }),
  });
  assert.equal(unconfigured.status, 503);
  const errorBody = (await unconfigured.json()) as ApiErrorView;
  assert.equal(errorBody.error.code, "AGENT_NOT_CONFIGURED");
  assert.equal(errorBody.error.commandId, "command-http");

  const detail = await fetch(`${server.baseUrl}/api/conversations/${created.id}`, {
    headers: { Cookie: cookie },
  });
  const detailBody = (await detail.json()) as ConversationDetail;
  assert.equal(detailBody.messages[0].deliveryStatus, "failed");
});

test("guest cookie supports an explicit trusted HTTPS iframe preview mode", async (context) => {
  const previousSameSite = process.env.COOKIE_SAME_SITE;
  process.env.COOKIE_SAME_SITE = "none";
  context.after(() => {
    if (previousSameSite === undefined) {
      delete process.env.COOKIE_SAME_SITE;
    } else {
      process.env.COOKIE_SAME_SITE = previousSameSite;
    }
  });

  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const app = createApp({
    store: temporary.store,
    frontendDist: false,
    disableRateLimits: true,
    getAgentClient: () => {
      throw new Error("Not needed for cookie verification");
    },
  });
  const server = await startTestServer(app);
  context.after(server.close);

  const response = await fetch(`${server.baseUrl}/api/conversations`);
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie") ?? "";
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=None/i);
  assert.match(cookie, /Secure/i);
});

test("production static hosting serves the SPA without intercepting API routes", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  const frontendDist = join(temporary.directory, "frontend");
  await mkdir(join(frontendDist, "assets"), { recursive: true });
  await writeFile(
    join(frontendDist, "index.html"),
    "<!doctype html><title>CreatorFlow test</title>",
  );
  await writeFile(join(frontendDist, "assets", "app.js"), "console.log('creatorflow');");
  const app = createApp({
    store: temporary.store,
    frontendDist,
    disableRateLimits: true,
    getAgentClient: () => {
      throw new Error("Not needed for static hosting");
    },
  });
  const server = await startTestServer(app);
  context.after(server.close);

  const index = await fetch(`${server.baseUrl}/`);
  assert.equal(index.status, 200);
  assert.match(index.headers.get("content-type") ?? "", /text\/html/);
  assert.match(await index.text(), /CreatorFlow test/);

  const spaRoute = await fetch(`${server.baseUrl}/c/conversation-1`);
  assert.equal(spaRoute.status, 200);
  assert.match(await spaRoute.text(), /CreatorFlow test/);

  const asset = await fetch(`${server.baseUrl}/assets/app.js`);
  assert.equal(asset.status, 200);
  assert.match(await asset.text(), /creatorflow/);

  const apiMissing = await fetch(`${server.baseUrl}/api/not-a-route`);
  assert.equal(apiMissing.status, 404);
  assert.match(apiMissing.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(((await apiMissing.json()) as ApiErrorView).error.code, "NOT_FOUND");
});

test("SSE streams complete snapshots and persists the final artifact", async (context) => {
  const temporary = await createTemporaryStore();
  context.after(temporary.cleanup);
  let current: AgentResponseView = responseFixture({
    id: "resp_stream",
    status: "queued",
    phase: "queued",
    sequenceNumber: 1,
  });
  const agent = {
    responses: {
      create: async () => current,
      retrieve: async () => current,
      stream: async function* () {
        current = responseFixture({
          id: "resp_stream",
          status: "completed",
          phase: "finished",
          sequenceNumber: 2,
          outputText: "Done",
          artifacts: [
            {
              id: "artifact_stream",
              type: "fal.artifact",
              kind: "media",
              media_type: "image",
              revision: 1,
              files: [
                {
                  role: "generated",
                  url: "https://media.example/stream.png",
                  mime_type: "image/png",
                },
              ],
            },
          ],
        });
        yield current;
      },
    },
  } as unknown as AgentClient;
  const app = createApp({
    store: temporary.store,
    getAgentClient: () => agent,
    disableRateLimits: true,
    frontendDist: false,
  });
  const server = await startTestServer(app);
  context.after(server.close);

  const listResponse = await fetch(`${server.baseUrl}/api/conversations`);
  const cookie = guestCookie(listResponse);
  const createdResponse = await fetch(`${server.baseUrl}/api/conversations`, {
    method: "POST",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: "{}",
  });
  const created = (await createdResponse.json()) as ConversationDetail;
  const submitted = await fetch(`${server.baseUrl}/api/conversations/${created.id}/messages`, {
    method: "POST",
    headers: { ...jsonHeaders, Cookie: cookie },
    body: JSON.stringify({
      commandId: "command-stream",
      content: "Generate a stream test image",
      refineArtifactId: null,
    }),
  });
  assert.equal(submitted.status, 202);

  const events = await fetch(`${server.baseUrl}/api/responses/resp_stream/events`, {
    headers: { Cookie: cookie },
  });
  assert.equal(events.status, 200);
  assert.match(events.headers.get("content-type") ?? "", /text\/event-stream/);
  assert.equal(events.headers.get("x-accel-buffering"), "no");
  const body = await events.text();
  assert.equal(body.match(/event: snapshot/g)?.length, 2);
  assert.match(body, /"status":"completed"/);
  assert.match(body, /https:\/\/media\.example\/stream\.png/);
  const snapshots = body
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as ResponseResult);
  assert.equal(snapshots[0].conversation.id, created.id);
  assert.equal(snapshots[1].conversation.messages.at(-1)?.content, "Done");
  assert.equal(snapshots[1].conversation.artifacts[0].id, "artifact_stream");

  const detail = await fetch(`${server.baseUrl}/api/conversations/${created.id}`, {
    headers: { Cookie: cookie },
  });
  const detailBody = (await detail.json()) as ConversationDetail;
  assert.equal(detailBody.activeResponseId, null);
  assert.equal(detailBody.artifacts.length, 1);
});
