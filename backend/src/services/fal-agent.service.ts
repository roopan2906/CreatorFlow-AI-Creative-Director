import { createFalClient, type AgentClient } from "@fal-ai/client";

const PLACEHOLDER_KEY = "replace_with_your_agent_enabled_fal_key";
let cachedAgent: AgentClient | undefined;

/** Create an Agent client using the official shared fal client configuration. */
export function createFalAgent(credentials?: string): AgentClient {
  return createFalClient({ credentials }).agent;
}

/**
 * Return the server-side Agent client used by application routes.
 * The credential is read only in this backend module and is never sent to React.
 */
export function getFalAgent(): AgentClient {
  const credentials = process.env.FAL_KEY;

  if (!credentials || credentials === PLACEHOLDER_KEY) {
    throw new Error(
      "FAL_KEY is not configured. Copy .env.example to backend/.env and add an AGENT-enabled key.",
    );
  }

  cachedAgent ??= createFalAgent(credentials);
  return cachedAgent;
}
