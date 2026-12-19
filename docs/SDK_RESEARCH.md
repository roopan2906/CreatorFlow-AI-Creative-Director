# fal Agent SDK research

Research date: **2026-12-19**.

## Official sources inspected

- [Agent SDK overview](https://fal.ai/docs/documentation/agent/sdk)
- [Quickstart](https://fal.ai/docs/documentation/agent/sdk/quickstart)
- [Client configuration](https://fal.ai/docs/documentation/agent/sdk/configuration)
- [Responses and recovery](https://fal.ai/docs/documentation/agent/sdk/responses)
- [Questions and approvals](https://fal.ai/docs/documentation/agent/sdk/inputs)
- [Media and costs](https://fal.ai/docs/documentation/agent/sdk/media)
- [Method reference](https://fal.ai/docs/documentation/agent/sdk/methods)
- [Type reference](https://fal.ai/docs/documentation/agent/sdk/types)
- [Errors and troubleshooting](https://fal.ai/docs/documentation/agent/sdk/errors)
- [Access and pricing](https://fal.ai/docs/documentation/agent/access-and-pricing)

## Installation and initialization

The Agent SDK is part of `@fal-ai/client`; it is not a separate npm package. The current official guides explicitly use:

```bash
npm install --save-exact @fal-ai/client@1.11.0-alpha.4
```

```ts
import { createFalClient } from "@fal-ai/client";

const agent = createFalClient({
  credentials: process.env.FAL_KEY,
}).agent;
```

The guides recommend Node.js 22.22 or later. The package itself declares a broader Node `>=18` engine range, but this project follows the guide's runtime recommendation.

The key must have the **AGENT** permission preset. Agent requests use `https://fal.ai/api/agent-v2/sdk`. Browser sessions do not authenticate SDK requests, and the official configuration guide says to keep the key on a server.

## Version compatibility finding

On the research date, `npm view @fal-ai/client dist-tags --json` returned:

```json
{
  "latest": "1.11.0",
  "alpha": "1.11.0-alpha.6"
}
```

The published tarballs for `1.11.0-alpha.4`, `1.11.0-alpha.6`, and `1.11.0` were inspected directly:

- `1.11.0-alpha.4` exports `createFalClient(...).agent`, `AgentClient`, response helpers, errors, and Agent types from its main entry point.
- `1.11.0-alpha.6` and `1.11.0` do not export the documented Agent API from their main entry point.

[fal-js PR #242](https://github.com/fal-ai/fal-js/pull/242) states that the Agent alpha was to ship from its release branch and was reverted from main; it also notes that the revert did not change published packages.

**Decision:** pin `1.11.0-alpha.4` exactly. Do not replace it with `latest` or the `@alpha` dist-tag. Re-verify the official docs and package exports before any future upgrade.

## Documented APIs relevant to CreatorFlow

| Capability                 | Documented API                                                         | Product use                                                  |
| -------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| Create and wait            | `agent.run(request, options?)`                                         | Simple execution and the Phase 1 smoke test                  |
| Create and observe         | `agent.stream(request, options?)`                                      | New task with complete response snapshots                    |
| Durable submission         | `agent.responses.create(request, options?)`                            | Save the accepted response ID before observation             |
| Read/reconnect             | `responses.retrieve(id)`, `responses.wait(id)`, `responses.stream(id)` | Recovery after disconnect or restart                         |
| Questions and approvals    | `response.pending_inputs`, `responses.answer(id, input, options?)`     | Render real input requests and resume the same response      |
| Cancellation               | `responses.cancel(id)`                                                 | Explicit server cancellation; a timeout is not cancellation  |
| Conversation context       | `conversation` or `previous_response_id` in `AgentRequest`             | Multi-turn creative refinement                               |
| Generated media            | `response.artifacts`, `agent.artifacts.retrieve(id)`                   | Preview, download, and media recovery                        |
| Reference-based refinement | `fal.input_artifact` content part                                      | Reuse a previous artifact in a new response                  |
| Execution errors           | `response.status`, `response.error`, operation errors                  | Distinguish accepted-but-failed work from transport failures |
| Request errors             | `AgentRequestError`                                                    | Handle HTTP, timeout, network, and protocol failures         |

### Response handling rules

- `agent.stream()` and `responses.stream()` yield **complete snapshots**, not text deltas. Replace displayed state instead of appending each snapshot.
- Status values are `queued`, `in_progress`, `completed`, `incomplete`, `failed`, and `cancelled`.
- `fal.phase` can be `queued`, `running`, `waiting_for_input`, `cancelling`, or `finished`.
- Observation also stops for pending input or a saved answer that could not resume.
- `output_text`, `artifacts`, `final_artifacts`, and `pending_inputs` are derived getters omitted by `JSON.stringify()`. Serialize them explicitly in backend DTOs.
- Operations can contain their own status, error, artifact IDs, and optional real progress. Do not invent percentages.

### Recovery rules

- Save the exact request body and idempotency key before an uncertain submission.
- Retry an uncertain create or answer with the same body and key; a new key can create new paid work.
- Save response IDs so an existing task can be observed after a disconnect or process restart.
- Aborting a signal, closing a stream, or reaching a local timeout does **not** cancel server execution.
- After answering a pending input, resume observation using the same response ID.

### Media rules

- Pending generation appears as a `fal.operation`; completed media appears as a `fal.artifact`.
- Artifact files contain a role, URL, MIME type, and optional expiry.
- Artifact reads enforce ownership and retention; IDs and URLs must not be treated as permanent public storage.
- A refinement can include `{ type: "fal.input_artifact", artifact_id }` alongside new text in the same conversation.
- A failed response can retain usable artifacts, and individual operations can fail even when the overall response completes.

## Phase 1 verification evidence

| Check                                 | Result                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm install`                         | Passed; npm reported 0 vulnerabilities                                                    |
| `npm ls @fal-ai/client`               | Passed; exactly `1.11.0-alpha.4` installed                                                |
| `npm run check:agent`                 | Passed; real package export and initialization verified, no generation request made       |
| `npm run typecheck`                   | Passed for backend and frontend                                                           |
| `npm run lint`                        | Passed                                                                                    |
| `npm run format:check`                | Passed                                                                                    |
| `npm run build`                       | Passed for backend and frontend                                                           |
| Credential-free `npm run smoke:agent` | Failed safely as intended before generation, with a clear `FAL_KEY` configuration message |
| Backend and frontend startup          | Passed on `0.0.0.0:3001` and `0.0.0.0:5173`                                               |
| Direct and Vite-proxied `/api/health` | Passed                                                                                    |
| Compiled backend health               | Passed                                                                                    |
| **Live Agent image generation**       | **Not run: no fal credential is configured in this environment**                          |

No mock response, static generated image, or fabricated progress is used by the smoke test or application.
