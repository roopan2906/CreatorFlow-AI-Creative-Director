# Implementation checklist

A checked item means the corresponding local implementation or verification action actually ran. Live fal acceptance is tracked separately and is not inferred from test doubles.

## Phase 0 — Research and architecture

- [x] Inspect the existing repository and assignment requirements.
- [x] Inspect official Agent SDK overview, quickstart, configuration, responses/recovery, inputs, media, types, errors, and access/pricing documentation.
- [x] Inspect published SDK packages and identify the Agent alpha compatibility risk.
- [x] Record findings in `docs/SDK_RESEARCH.md`.
- [x] Receive approval for the exact SDK pin, Express backend, and backend-local JSON persistence behind a repository interface.

## Phase 1 — Foundation and SDK tooling

- [x] Create npm workspaces for shared code, React frontend, and Express backend.
- [x] Configure strict TypeScript, ESLint, Prettier, Vite, Tailwind CSS, and Lucide.
- [x] Ignore credentials, dependencies, build output, local data, and temporary artifacts.
- [x] Pin `@fal-ai/client` to `1.11.0-alpha.4` exactly.
- [x] Verify documented Agent exports and initialization without generation.
- [x] Add a real generation smoke script with status, pending-input, error, and artifact handling.
- [x] Verify credential-free startup and the intended missing-key guard.
- [x] Commit foundation as `a54bb73`.

## Phase 2 — Backend workflow and persistence

- [x] Add shared DTOs and explicit SDK snapshot/artifact/operation/input serializers.
- [x] Add guest ownership, validation, public errors, and rate limits.
- [x] Add repository contract, atomic JSON persistence, owner-scoped records, and restart recovery.
- [x] Implement message creation, follow-up context, source-artifact references, SSE, answers, and cancellation.
- [x] Persist exact command bodies, fingerprints, response/conversation IDs, and idempotency keys.
- [x] Implement creative-direction parsing without fabricated values.
- [x] Implement artifact refresh and HTTPS/size-limited backend downloads.
- [x] Verify backend checkpoint as commit `4de0f64`.

## Phase 3 — React creative workspace

- [x] Build the responsive sidebar, mobile drawer, welcome state, chat thread, and multiline composer.
- [x] Connect same-origin HTTP, downloads, and native EventSource recovery.
- [x] Render real generation status, operations, pending clarifications, and approvals.
- [x] Add saved-command resume for failed and interrupted submissions.
- [x] Add latest-image reference opt-in for contextual refinement.
- [x] Add artifact preview/source/download, refresh, and invalid/expired states.
- [x] Add local history, Explore, settings, reduced motion, and confirmed history clearing.
- [x] Add Express production static/SPA hosting with JSON API 404s.
- [x] Verify application checkpoint as commit `172826a`.

## Phase 4 — Recovery, accessibility, and polish

- [x] Block new backend submissions during actual pending input even when `activeResponseId` is clear.
- [x] Preserve cancellation idempotency across fresh browser command IDs after reload.
- [x] Classify malformed, insecure, expired, and valid media URLs in shared tested code.
- [x] Fix muted-text contrast and verify seven axe WCAG A/AA states with zero violations.
- [x] Verify mobile focus containment, Escape, focus restoration, and reduced-motion behavior in Chromium.
- [x] Capture six genuine desktop/mobile browser screenshots.
- [x] Reproduce and fix the cross-site iframe guest-cookie failure; verify the same workflow retains one owner, message, and command with `COOKIE_SAME_SITE=none`.

## Phase 5 — Full local verification

- [x] Prettier formatting check.
- [x] Strict shared/backend/frontend typechecks.
- [x] ESLint with zero errors/warnings.
- [x] **18/18 Node tests passed.**
- [x] Offline official SDK export/initialization check; no generation request.
- [x] Shared, backend, and frontend production builds.
- [x] Production HTTP, SPA fallback, and health API checks.
- [x] Real Chromium workflow and accessibility verification; see `docs/VERIFICATION.md`.
- [x] Run dependency audit: **0 vulnerabilities**.
- [x] Review the final diff for credentials, temporary files, and generated data.

## Phase 6 — Documentation and submission

- [x] Rewrite `README.md` for the implemented application and honest verification boundary.
- [x] Add the one-page `docs/PRODUCT_DECISIONS.md` write-up.
- [x] Add `docs/ARCHITECTURE.md` and `docs/ROADMAP.md`.
- [x] Add `docs/VERIFICATION.md` with commands, browser evidence, and remaining gates.
- [x] Include genuine screenshots; do not fabricate a media-success capture.
- [x] Commit the final verified documentation/accessibility checkpoint as `eca1e05`.
- [ ] Publish the requested public `creatorflow-ai-creative-agent` repository link and record it here. **Blocked:** GitHub returned HTTP 403 for both rename and repository creation; reconnect GitHub in Arena.

## Live acceptance gate — open

- [ ] Configure an AGENT-enabled `FAL_KEY` locally and run `npm run smoke:agent` (may incur charges).
- [ ] Generate a real image through the web workflow and inspect actual SDK status/artifact data.
- [ ] Verify a real contextual refinement with source-artifact reference.
- [ ] Exercise real pending input if requested; never fabricate one for a screenshot.
- [ ] Preview, refresh, open, and download real media.
- [ ] Capture genuine media-success/refinement screenshots.
- [ ] Verify Firefox/WebKit and real mobile devices if submission requirements expand beyond Chromium.

**Current blocker:** no `FAL_KEY` or `backend/.env` exists. Local behavior is verified; live SDK compatibility and real media generation are not.
