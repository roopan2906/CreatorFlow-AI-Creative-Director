# V1/V2 roadmap

## V1 — conversational image creative director

### Implemented and locally verified

- [x] Natural-language multiline composer and responsive conversation thread.
- [x] Official fal Agent SDK execution isolated on the Express backend.
- [x] Saved fal conversation/response IDs and complete snapshot projection.
- [x] Real SDK-derived queued/running/waiting/completed/incomplete/failed/cancelled states and operation details.
- [x] SSE observation, native reconnect, saved-response retrieval, and explicit manual recovery.
- [x] Idempotent message, answer, and cancellation commands with persistent recovery data.
- [x] Creative Director Mode using only valid agent-provided direction.
- [x] Pending clarifications and approvals with backend answer validation.
- [x] Conversational image refinement with conversation and source-artifact references.
- [x] Guest-scoped local conversation history and settings through a repository interface.
- [x] Explore gallery, media preview/source opening, fresh URL retrieval, and limited backend download.
- [x] Expired, malformed, preview-failure, empty, loading, partial, and failure UI states.
- [x] Responsive accessible shell, mobile focus management, and reduced motion.
- [x] Strict typechecks, lint, formatting, production builds, 18 Node tests, and Chromium/axe verification.

### Live acceptance gate — still open

- [ ] Run a real AGENT-enabled image generation and inspect the actual response/artifact.
- [ ] Verify a real contextual image refinement and source-artifact reference.
- [ ] Exercise real pending input if the agent requests it; do not fabricate a question for a screenshot.
- [ ] Preview, refresh, and download the real artifact; record actual SDK/media compatibility.
- [ ] Capture genuine media-success screenshots and replace the current verification-boundary note.

**Entry requirement:** configure an AGENT-enabled key locally and run `npm run smoke:agent`, then exercise the web workflow. This may incur fal charges. No live gate is marked complete from test doubles.

## V2 — roadmap only

These items are intentionally absent from the V1 navigation and composer. They require product and security work rather than placeholder controls.

### Next, after live V1 validation

1. **Reference uploads:** validate file type/size, scan content, store ownership, and map uploads to documented SDK artifact inputs.
2. **Video workflow:** confirm model/operation support, longer execution recovery, bandwidth costs, streaming playback, and large-file delivery. Generic SDK video rendering is not represented as a validated V1 video workflow.
3. **Advanced conversational editing:** define which operations are true source edits versus new generation and show honest before/after revisions.

### Then, with user evidence

4. **Multiple models and advanced generation settings:** expose only documented parameters with validation, defaults, cost expectations, and model-specific capability handling.
5. **Reusable skills/prompts:** versioned user-owned libraries, sharing rules, and safe prompt/instruction handling. Current starter cards are not a saved skill system.

### Platform foundation for collaboration

6. **Authentication and authorization:** real identities, session protection, account recovery, and per-resource authorization.
7. **Cloud history:** shared transactional database, migrations, backups, retention controls, and multi-process recovery.
8. **Project folders:** owned organization of conversations/artifacts with authorization and migration from guest history.
9. **Collaboration:** shared projects, presence/permissions, activity rules, abuse controls, and concurrent-edit behavior.

## Explicit non-goals for the MVP

No simulated agent intelligence, static substitute generation, fake progress percentages, nonfunctional upload/settings buttons, implied cloud sync, hidden model charges, or claims of pixel-level editing without an actual edit operation.
