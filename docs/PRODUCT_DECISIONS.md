# Product engineering decisions — one-page write-up

## Problem and target user

Independent designers, marketers, and small studios often start with a rough idea rather than a production-ready prompt. Existing generation tools can produce an image, but context is easily lost between prompts, source images, and model settings. CreatorFlow targets users who want to explore commercial image concepts conversationally and refine a real result without learning a node-based workflow.

The MVP promise is **“From imagination to creation”**: describe the subject, audience, style, mood, and format; inspect the real agent result; then refine it in the same conversation.

## V1 priorities

1. **Trust the generation path.** Use the official fal Agent SDK on a backend, never expose credentials, and show only real response/operation/artifact state.
2. **Preserve creative context.** Save fal conversation/response IDs and support follow-ups that reference a prior generated image.
3. **Make interruption recoverable.** Persist exact commands and idempotency keys; support clarification, approval, cancellation, reconnect, and retry without intentionally duplicating work.
4. **Finish the core loop.** Provide responsive chat, Creative Director Mode, local history, media preview/download, expiring-URL recovery, and honest empty/loading/partial/failure states.
5. **Keep scope small.** No fake uploads, cloud sync, model picker, editor, or saved-skill controls.

## V2 priorities

After a live image/refinement workflow is validated, prioritize reference uploads and video, then advanced editing and model choice. Authentication and database-backed cloud history are prerequisites for project folders, collaboration, and reusable shared skills/prompt libraries. Advanced generation settings should follow user evidence rather than adding controls speculatively.

## Trade-offs and technical choices

- **React + TypeScript + Vite + Tailwind + Lucide:** a small, strict, responsive component system with accessible semantic controls.
- **Express backend:** required for secret keeping, SDK execution, SSE, owner checks, and media retrieval; it is not a general fal proxy.
- **Exact `1.11.0-alpha.4` SDK pin:** the documented Agent API is an alpha compatibility gate. Silent upgrades could change methods or response shapes.
- **Shared DTOs and explicit serializers:** SDK derived getters such as `output_text`, `artifacts`, and `pending_inputs` are selected explicitly because `JSON.stringify(response)` omits them.
- **Repository-backed JSON persistence:** atomic writes and serialized mutations are proportionate for a single-process MVP. A database is deliberately deferred until authentication/cloud history arrives.
- **Guest cookies instead of auth:** random HttpOnly owner IDs isolate local records without implying account security. This is not suitable as hostile multi-tenant authentication.
- **Complete SSE snapshots:** replacing state from SDK snapshots avoids duplicated tokens/artifacts and matches the documented stream contract.
- **Backend media download:** fresh SDK URLs and HTTPS/size checks are enforced server-side; the 25 MB limit favors predictable MVP memory use over unlimited proxying.

## Challenges and learnings

The hardest problem was not drawing chat UI; it was defining ownership of uncertain work. A timeout does not prove that fal failed, and aborting a browser stream does not stop remote execution. Persisting command IDs, exact bodies, response/conversation IDs, and idempotency keys makes retry an explicit recovery action rather than a blind second generation.

Pending inputs also changed the state model: a waiting response can clear the active-response pointer, so both UI and backend must inspect actual pending input rather than relying on one flag. Media URLs are temporary capabilities, not permanent files, so refresh and invalid/expired states are part of the core loop.

Finally, accessibility exposed implementation bugs that visual review missed. Readable muted colors, hidden off-canvas focus, focus trapping/restoration, and truly disabling reduced-motion transitions were verified in Chromium with axe. The next essential lesson must come from a real AGENT-enabled run: confirm live SDK compatibility, actual image refinement, pending inputs, and media download before calling the MVP acceptance gate complete.
