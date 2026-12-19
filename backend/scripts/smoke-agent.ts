import { AgentRequestError, type AgentResponseView } from "@fal-ai/client";
import { createFalAgent, getFalAgent } from "../src/services/fal-agent.service.js";

const SMOKE_PROMPT =
  "Generate a simple studio product photograph of a blue ceramic mug on a neutral background.";

function summarizeResponse(response: AgentResponseView) {
  return {
    id: response.id,
    status: response.status,
    phase: response.fal.phase,
    conversationId: response.fal.conversation_id,
    sequenceNumber: response.fal.sequence_number,
    outputText: response.output_text,
    pendingInputs: response.pending_inputs,
    error: response.error,
    artifacts: response.artifacts.map((artifact) => ({
      id: artifact.id,
      kind: artifact.kind,
      mediaType: artifact.media_type ?? null,
      revision: artifact.revision,
      files: artifact.files ?? [],
    })),
  };
}

async function main(): Promise<void> {
  if (process.argv.includes("--check-only")) {
    const agent = createFalAgent();
    const requiredMethods = [
      agent.run,
      agent.stream,
      agent.responses?.create,
      agent.responses?.retrieve,
      agent.responses?.stream,
      agent.responses?.answer,
      agent.responses?.cancel,
      agent.artifacts?.retrieve,
    ];

    if (!requiredMethods.every((method) => typeof method === "function")) {
      throw new Error("The installed package does not expose the documented Agent API.");
    }

    console.log("Agent SDK export and initialization check passed.");
    console.log("No generation request was made.");
    return;
  }

  const agent = getFalAgent();
  console.log("Submitting a real Agent request. This may incur fal charges.");

  const response = await agent.run(
    { input: SMOKE_PROMPT },
    {
      timeoutMs: 5 * 60 * 1000,
      onAccepted: (accepted) => {
        console.log(`Accepted response: ${accepted.id}`);
      },
    },
  );

  // Derived getters are selected explicitly because JSON.stringify omits them.
  console.log(JSON.stringify(summarizeResponse(response), null, 2));

  if (response.fal.phase === "waiting_for_input") {
    console.error("The Agent requested input, so the smoke test did not confirm an image.");
    process.exitCode = 2;
    return;
  }

  if (response.status !== "completed") {
    console.error(`Agent execution ended with status: ${response.status}`);
    process.exitCode = 1;
    return;
  }

  const imageArtifacts = response.artifacts.filter(
    (artifact) => artifact.media_type === "image" && (artifact.files?.length ?? 0) > 0,
  );

  if (imageArtifacts.length === 0) {
    console.error("The Agent completed without returning an image artifact with a file URL.");
    process.exitCode = 1;
    return;
  }

  console.log(`Live Agent smoke test passed with ${imageArtifacts.length} image artifact(s).`);
}

main().catch((error: unknown) => {
  if (error instanceof AgentRequestError) {
    const httpStatus = error.status ? ` (HTTP ${error.status})` : "";
    console.error(`Agent request failed${httpStatus}: ${error.message}`);

    if (error.responseId) {
      console.error(`Response ID for recovery: ${error.responseId}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : String(error));
  }

  process.exitCode = 1;
});
