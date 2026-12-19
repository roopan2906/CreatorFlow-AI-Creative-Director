# Implementation checklist

This checklist records verified progress. A checked item means the corresponding local check or live workflow has actually been run.

## Phase 0 — Research and architecture

- [x] Inspect the existing repository.
- [x] Inspect the official Agent SDK overview, quickstart, configuration, responses/recovery, inputs, media, types, and errors documentation.
- [x] Verify the published SDK package exports and identify the version-pinning risk.
- [x] Propose the architecture, project structure, phases, and technical risks.
- [x] Receive approval to begin Phase 1.

## Phase 1 — Foundation and SDK proof

Local foundation completed and verified on 2026-12-19:

- [x] Create npm workspaces for the React frontend and Express backend.
- [x] Configure strict TypeScript, ESLint, Prettier, Vite, and Tailwind CSS.
- [x] Add environment placeholders and ignore local credentials, dependencies, build output, and local data.
- [x] Pin `@fal-ai/client` to `1.11.0-alpha.4` exactly.
- [x] Verify the documented Agent export and client initialization without making a generation request.
- [x] Add a real generation smoke script with explicit status, pending-input, error, and artifact handling.
- [x] Run typecheck, lint, formatting, and production builds.
- [x] Start both applications and verify the frontend, direct backend health, and Vite-proxied health endpoint.
- [x] Verify the credential-free failure path stops before generation and that no `.env` file is present.
- [ ] Run a live Agent image generation using an AGENT-enabled `FAL_KEY` (blocked: no credential is configured; may incur charges).

**Phase 1 gate:** local setup and offline SDK initialization are proven. The live generation gate remains open and must not be marked complete until `npm run smoke:agent` returns a real image artifact.

## Later phases

- [ ] Phase 2 — Responsive frontend foundation.
- [ ] Phase 3 — Agent API, streaming, recovery, questions, and approvals.
- [ ] Phase 4 — Creative direction, artifact-reference refinement, preview, and download.
- [ ] Phase 5 — Conversation history, Explore, Settings, accessibility, and polish.
- [ ] Phase 6 — Full verification.
- [ ] Phase 7 — Documentation, genuine screenshots, and submission.
