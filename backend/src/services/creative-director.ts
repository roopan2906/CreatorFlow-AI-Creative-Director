import type { WorkspaceSettings } from "@creatorflow/shared";

const CREATIVE_DIRECTOR_INSTRUCTIONS = `Act as the user's creative director. Infer the intended image, subject, visual style, colour direction, mood, aspect ratio, and target platform from the conversation. Ask a question only when essential information is missing; otherwise proceed without delay. When a previous artifact is referenced, use it as the source for the requested refinement and do not claim a pixel-level edit unless one was actually performed.`;

const DIRECTION_BLOCK_INSTRUCTIONS = `Include exactly one <creatorflow_direction> block in your response containing compact JSON with these keys: content_type, subject, visual_style, colour_direction, mood, aspect_ratio, target_platform. Use string values only for direction actually inferred from the conversation and null for unknown values. Never invent values. Do not delay generation just to produce this block.`;

export function buildDirectionalPrompt(content: string, settings: WorkspaceSettings): string {
  const directionInstructions = settings.creativeDirection
    ? `\n\n${DIRECTION_BLOCK_INSTRUCTIONS}`
    : "";

  return `${content}\n\n${CREATIVE_DIRECTOR_INSTRUCTIONS}${directionInstructions}`;
}
