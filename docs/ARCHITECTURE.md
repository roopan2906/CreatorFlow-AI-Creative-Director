# Architecture and recovery

## Overview

CreatorFlow uses three npm workspaces:

- `frontend`: React 19, strict TypeScript, Vite, Tailwind CSS 4, Lucide, and React Router.
- `backend`: Node/Express, the official `@fal-ai/client@1.11.0-alpha.4`, validation, SSE, and media handling.
- `shared`: isomorphic API DTOs, settings defaults, agent-status guards, and media URL classification.

The browser makes credentialed same-origin requests only. Vite proxies `/api` in development; Express serves the built SPA and API in production. The fal credential is read only by `backend/src/services/fal-agent.service.ts`.

## Request and generation flow

1. `guestSession` reads or creates a random 256-bit guest ID in an HttpOnly cookie. Every conversation, command, artifact, and settings record is owner-scoped.
2. Zod validates request bodies. General and generation rate limiters use the guest ID.
3. `AgentOrchestrationService` builds the documented Agent request. Follow-ups include the saved `conversation`; image refinement also includes `{type: "fal.input_artifact", artifact_id, revision}`.
4. Before SDK execution, a message/answer/cancel command stores its command ID, canonical client fingerprint, exact SDK body, response/conversation association, and idempotency key.
5. The backend calls `responses.create`, `responses.answer`, or `responses.cancel` as appropriate. Accepted response IDs are persisted before observation continues.
6. `serializeSnapshot` explicitly maps status, phase, sequence, output text, operations, artifacts, final artifact IDs, pending inputs, pending submission, and errors. Derived SDK getters are not assumed to survive JSON serialization.
7. The projected conversation replaces the corresponding assistant snapshot and upserts artifact records. Creative-direction JSON is displayed only if valid; malformed blocks are removed without inventing values.
8. `GET /api/responses/:id/events` retrieves the saved response, sends a complete `ResponseResult`, then uses `responses.stream` for complete snapshots. Browser `EventSource` replaces state rather than appending deltas.

## Recovery model

| Situation                                | Recovery behavior                                                                                                                                                |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Message response is uncertain            | Retry the saved user command. The backend reuses its fingerprint and idempotency key; an accepted response is retrieved instead of recreated.                    |
| Browser disconnects during generation    | Native SSE reconnects. The server retrieves by saved response ID; aborting observation does not claim to stop fal execution.                                     |
| Server restarts with a `sending` message | The thread exposes **Resume saved request/answer** instead of showing permanent activity.                                                                        |
| Clarification or approval is required    | Render actual `pending_inputs`; validate option IDs, cardinality, free text, and accepted decisions before calling `responses.answer` with the same response ID. |
| Answer outcome is uncertain              | Preserve the exact answer command. Observation alone never resubmits it; SDK `pending_submission` and saved user answers expose retry.                           |
| Cancellation outcome is uncertain        | Reuse the latest saved cancel command for that response, preserving its original idempotency key even if the browser generates a new ID after reload.            |
| Media URL expires or is malformed        | Classify it in the shared UI helper, offer SDK artifact refresh, and require valid HTTPS again during download.                                                  |

New messages are rejected while a response is active, a saved submission is unresolved, or actual pending input remains. This backend check does not depend solely on the UI or `activeResponseId`.

## HTTP surface

| Route                                    | Purpose                                             |
| ---------------------------------------- | --------------------------------------------------- |
| `GET /api/health`                        | Liveness without generation                         |
| `GET/POST/DELETE /api/conversations`     | List, create, or clear guest history                |
| `GET /api/conversations/:id`             | Read an owned conversation                          |
| `POST /api/conversations/:id/messages`   | Submit/resume a message command                     |
| `GET /api/responses/:id`                 | Retrieve and project a saved response               |
| `GET /api/responses/:id/events`          | SSE snapshots and heartbeats                        |
| `POST /api/responses/:id/answers`        | Submit/resume a pending-input answer                |
| `POST /api/responses/:id/cancel`         | Submit/resume cancellation                          |
| `GET /api/artifacts`                     | List owned artifacts for Explore                    |
| `GET /api/artifacts/:id`                 | Refresh an artifact through the SDK                 |
| `GET /api/artifacts/:id/download?file=N` | Refresh and download one HTTPS file, maximum 25 MB  |
| `GET/PUT /api/settings`                  | Read/update guest generation and motion preferences |

## Persistence

`ConversationStore` exposes `read` and `transaction`. `JsonFileConversationRepository` serializes mutations, clones data at the boundary, and writes through a temporary file plus atomic rename. Records include conversations, messages, artifacts, commands, and per-guest settings.

Default path: `backend/data/creatorflow.json`. Override with `CREATORFLOW_DATA_FILE`. The adapter is intentionally single-process; it is not a cloud database or a multi-writer lock.

## Frontend state

- `useConversationList`: owned history and confirmed clearing.
- `useConversation`: route-scoped detail, send/retry/answer/cancel, SSE subscription, reconnect, and artifact refresh.
- `useSettings`: persisted aspect ratio, Creative Director Mode, and reduced motion.
- `PromptComposer`: multiline input, Ctrl/Cmd+Enter, validation, reference opt-in, and same-command composer retry.
- `GenerationStatus`: real response phase/status and operation progress counts; no fabricated percentages.
- `PendingInputForm`: returned questions/options and approval decisions only.
- `ArtifactCard`: valid/expired/invalid/preview-error states, refresh, source opening, and download feedback.

The mobile drawer hides off-screen links from focus, makes the background inert, traps Tab, supports Escape, restores trigger focus, and disables transitions when reduced motion is requested.

## Security and deployment boundaries

- No browser fal import, credential endpoint, or general SDK proxy.
- React escapes agent/content strings; creative-direction markup is parsed only on the backend and rendered as text.
- Owner checks apply to conversations, responses, artifacts, commands, and settings.
- Media downloads require HTTPS, reject redirects, use a 30-second upstream timeout, and enforce the 25 MB limit after as well as before buffering.
- Production serves static assets with SPA fallback only for non-API GET/HEAD requests; API failures remain JSON.
- Guest cookies are an MVP isolation mechanism, **not authentication**. They default to `SameSite=Lax`; a trusted HTTPS iframe preview can opt into `COOKIE_SAME_SITE=none` so cross-site API subrequests retain the guest ID. That embed mode requires Secure cookies and a fresh CSRF/third-party-cookie review before public production use.
- Public multi-tenant deployment needs real auth, a shared database, and a broader abuse/security review.

## Verification boundary

Unit/integration tests use explicit SDK and HTTP test doubles. Offline SDK initialization and strict source typechecks verify the installed package contract, but they do not prove live fal behavior. No credential, billable request, real generated artifact, or live media download has occurred in this environment.
