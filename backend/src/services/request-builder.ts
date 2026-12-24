import type { WorkspaceSettings } from "@creatorflow/shared";
import type { AgentInputContent, AgentRequest } from "@fal-ai/client";
import type { StoredConversation } from "../storage/types.js";
import { buildDirectionalPrompt } from "./creative-director.js";

export function buildAgentRequest(
  conversation: StoredConversation,
  content: string,
  refineArtifactId: string | null,
  settings: WorkspaceSettings,
): AgentRequest {
  const contentParts: AgentInputContent[] = [
    {
      type: "input_text",
      text: buildDirectionalPrompt(content, settings),
    },
  ];

  if (refineArtifactId) {
    contentParts.push({
      type: "fal.input_artifact",
      artifact_id: refineArtifactId,
      revision: 1,
    });
  }

  const fal: NonNullable<AgentRequest["fal"]> = {
    on_ambiguity: "ask",
  };

  if (settings.defaultAspectRatio !== "auto") {
    fal.generation_settings_overrides = {
      preferences: {
        aspect_ratio: settings.defaultAspectRatio,
      },
    };
  }

  return {
    ...(conversation.falConversationId ? { conversation: conversation.falConversationId } : {}),
    input: [
      {
        role: "user",
        content: contentParts,
      },
    ],
    fal,
  };
}
