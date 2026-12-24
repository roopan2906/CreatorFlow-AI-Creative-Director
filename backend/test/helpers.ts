import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import type {
  AgentArtifact,
  AgentInputRequest,
  AgentOperation,
  AgentResponseView,
  AgentStatus,
} from "@fal-ai/client";
import { JsonFileConversationRepository } from "../src/storage/json-file-repository.js";

export async function createTemporaryStore() {
  const directory = await mkdtemp(join(tmpdir(), "creatorflow-test-"));
  const filePath = join(directory, "creatorflow.json");
  const store = new JsonFileConversationRepository(filePath);

  return {
    store,
    filePath,
    directory,
    cleanup: () => rm(directory, { recursive: true, force: true }),
  };
}

export function responseFixture(options: {
  id?: string;
  status?: AgentStatus;
  phase?: AgentResponseView["fal"]["phase"];
  outputText?: string;
  operations?: AgentOperation[];
  artifacts?: AgentArtifact[];
  pendingInputs?: AgentInputRequest[];
  error?: AgentResponseView["error"];
  sequenceNumber?: number;
}): AgentResponseView {
  const status = options.status ?? "queued";
  const pendingInputs = options.pendingInputs ?? [];
  const operations = options.operations ?? [];
  const artifacts = options.artifacts ?? [];

  return {
    id: options.id ?? "resp_test",
    status,
    output: [...operations, ...pendingInputs],
    error: options.error ?? null,
    usage: null,
    fal: {
      conversation_id: "fal-conversation-test",
      phase:
        options.phase ??
        (status === "completed" || status === "failed" || status === "cancelled"
          ? "finished"
          : status === "queued"
            ? "queued"
            : "running"),
      sequence_number: options.sequenceNumber ?? 1,
      pending_input_ids: pendingInputs.map((input) => input.id),
      final_artifact_ids: [],
    },
    output_text: options.outputText ?? "",
    artifacts,
    final_artifacts: [],
    pending_inputs: pendingInputs,
  };
}

export async function startTestServer(app: Express) {
  const server = app.listen(0, "0.0.0.0");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

export function guestCookie(response: Response): string {
  const header = response.headers.get("set-cookie");
  if (!header) {
    throw new Error("Expected a guest session cookie.");
  }
  return header.split(";")[0];
}
