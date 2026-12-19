import assert from "node:assert/strict";
import test from "node:test";
import type { AgentArtifact, AgentInputRequest, AgentOperation } from "@fal-ai/client";
import {
  extractCreativeDirection,
  serializeSnapshot,
  toSdkAnswer,
} from "../src/services/serializers.js";
import { responseFixture } from "./helpers.js";

const artifact: AgentArtifact = {
  id: "artifact_1",
  type: "fal.artifact",
  kind: "media",
  media_type: "image",
  revision: 1,
  produced_by: "operation_1",
  files: [
    {
      role: "generated",
      url: "https://media.example/image.png",
      mime_type: "image/png",
      url_expires_at: "2026-12-20T00:00:00.000Z",
    },
  ],
  metadata: { width: 1024, height: 1024 },
};

const operation: AgentOperation = {
  id: "operation_1",
  type: "fal.operation",
  kind: "image_generation",
  name: "Generate image",
  status: "completed",
  artifact_ids: ["artifact_1"],
  error: null,
  progress: { completed: 1, total: 1, message: "Done" },
};

const clarification: AgentInputRequest = {
  id: "input_1",
  type: "fal.input_request",
  kind: "clarification",
  status: "pending",
  prompt: "Choose a format",
  questions: [
    {
      id: "question_1",
      text: "Which format?",
      multiple: false,
      allow_text: true,
      options: [{ id: "option_1", label: "Portrait", description: "9:16" }],
    },
  ],
};

test("snapshot serialization preserves operations, artifacts, and pending inputs", () => {
  const snapshot = serializeSnapshot(
    responseFixture({
      status: "in_progress",
      outputText: "Working",
      operations: [operation],
      artifacts: [artifact],
      pendingInputs: [clarification],
    }),
  );

  assert.equal(snapshot.responseId, "resp_test");
  assert.equal(snapshot.outputText, "Working");
  assert.equal(snapshot.operations[0].progress?.total, 1);
  assert.equal(snapshot.artifacts[0].files[0].mimeType, "image/png");
  assert.equal(snapshot.artifacts[0].metadata?.width, 1024);
  assert.equal(snapshot.pendingInputs[0].kind, "clarification");
  if (snapshot.pendingInputs[0].kind === "clarification") {
    assert.equal(snapshot.pendingInputs[0].questions[0].allowText, true);
    assert.equal(snapshot.pendingInputs[0].questions[0].options[0].description, "9:16");
  }
});

test("creative direction uses only valid agent-provided values", () => {
  const result = extractCreativeDirection(
    'Direction follows.\n<creatorflow_direction>{"content_type":"Poster","subject":"Coffee","visual_style":"Luxury","colour_direction":null,"mood":"Cinematic","aspect_ratio":"9:16","target_platform":"Instagram"}</creatorflow_direction>',
  );

  assert.equal(result.content, "Direction follows.");
  assert.equal(result.direction?.contentType, "Poster");
  assert.equal(result.direction?.subject, "Coffee");
  assert.equal(result.direction?.colourDirection, null);
  assert.equal(result.direction?.targetPlatform, "Instagram");
});

test("invalid creative direction JSON is never replaced with fabricated values", () => {
  const result = extractCreativeDirection(
    "Before<creatorflow_direction>{not-json}</creatorflow_direction>After",
  );
  assert.equal(result.content, "BeforeAfter");
  assert.equal(result.direction, null);
});

test("answer serialization uses the SDK's documented snake_case fields", () => {
  assert.deepEqual(
    toSdkAnswer({
      kind: "answers",
      answers: [
        {
          questionId: "question_1",
          selectedOptionIds: ["option_1"],
          text: "Additional detail",
        },
      ],
    }),
    {
      kind: "answers",
      answers: [
        {
          question_id: "question_1",
          selected_option_ids: ["option_1"],
          text: "Additional detail",
        },
      ],
    },
  );
});
