# CreatorFlow – AI Creative Director

**From imagination to creation.**

CreatorFlow is a conversational creative workspace for turning natural-language art direction into real media through the official fal Agent SDK. It preserves conversation and source-artifact context for refinements, renders SDK-derived status and pending inputs, and keeps guest-scoped local history.

> **Verification boundary:** the application, recovery logic, production build, and browser workflows are implemented and locally verified. **No live fal generation has been run in this environment because no AGENT-enabled `FAL_KEY` is configured.** Real media success, live pending inputs, and live SDK error compatibility therefore remain unverified. The app never substitutes mocks or static images for generation.

## Implemented V1 workflow

- Responsive dark-charcoal React workspace with accessible sidebar, mobile drawer, welcome state, multiline composer, and keyboard-focus states.
- Real backend execution through `@fal-ai/client` pinned exactly to `1.11.0-alpha.4`; the browser never imports fal or receives `FAL_KEY`.
- Conversation IDs, response IDs, complete SDK snapshots, operation status, assistant text, and artifact metadata persisted through a repository interface.
- Server-sent events using replace-by-snapshot updates, native reconnect, manual recovery, and saved-response retrieval after disconnects.
- Idempotent message, answer, and cancellation commands with exact request fingerprints and SDK idempotency keys.
- Creative Director Mode with agent-provided direction only; malformed or missing direction is never fabricated.
- Clarifications and approvals rendered from actual `pending_inputs`, validated on the backend, and answered against the same response ID.
- Contextual image refinement using the fal conversation ID and a `fal.input_artifact` reference to the latest generated image selected by the user.
- Local guest-scoped conversations, an Explore artifact gallery, generation preferences, reduced motion, and confirmed history clearing.
- Image/media preview, fresh SDK URL retrieval, expired/malformed URL states, source opening, and backend downloads with a 25 MB limit.
- Express production hosting for the built SPA and same-origin `/api` routes; Vite proxying during development.

Video generation, reference uploads, pixel-level editing, model selection, cloud history, authentication, folders, collaboration, reusable skill libraries, and advanced generation controls are **V2 roadmap items**, not hidden or placeholder V1 controls. See [the roadmap](docs/ROADMAP.md).

## Prerequisites

- Node.js **22.22 or later** (the SDK guide's recommended runtime)
- npm 10 or later
- For real generation only: a fal API key with the **AGENT** permission preset

The verified local runtime was Node `22.22.3` and npm `10.9.8`.

## Install and run in development

```bash
npm install
```

The app and credential-free checks do not require a key. To enable real generation, create `backend/.env` from the placeholder-only example and edit it locally:

```bash
cp .env.example backend/.env
```

Replace `FAL_KEY` with your own AGENT-enabled key. **Never paste the key into chat, browser code, or Git.** `backend/.env` is ignored.

Run two terminals from the repository root:

```bash
# Terminal 1 — API on 0.0.0.0:3001
npm run dev:backend

# Terminal 2 — Vite on 0.0.0.0:5173
npm run dev:frontend
```

Open the Vite URL. Browser requests use relative `/api` URLs and the Vite server proxies them to the backend. Without a key, navigation and settings work; a generation attempt returns an honest configuration error and preserves a resumable saved command.

## Run the production build

```bash
npm run build
NODE_ENV=production npm run start --workspace backend
```

Open `http://localhost:3001`. Express serves `frontend/dist`, falls back to `index.html` for non-API SPA routes, and keeps API 404s as JSON. `HOST` and `PORT` can override the defaults. Deploy behind HTTPS: production enables the Secure guest cookie. Run only one backend process with the local JSON repository.

For a **trusted HTTPS iframe preview** such as Arena, start the backend with `COOKIE_SAME_SITE=none` so cross-site API subrequests retain the guest session:

```bash
COOKIE_SAME_SITE=none NODE_ENV=production npm run start --workspace backend
```

The default remains `SameSite=Lax` for normal top-level deployments. `SameSite=None` is an embed-specific compatibility setting, not a substitute for authentication; review CSRF and third-party cookie requirements before using it in a public production deployment.

## Verification

```bash
npm run format:check
npm run typecheck
npm run lint
npm test
npm run check:agent   # SDK exports/initialization only; no generation
npm run build
npm audit
```

The current suite has **18 passing tests** covering command idempotency, follow-up context, configuration recovery, pending-input validation, cancellation recovery, guest isolation, settings, SSE projection, static hosting, persistence, serializers, media refresh/download, URL validation, and download limits. SDK and HTTP test doubles are explicit; these are not live fal tests.

Real Chromium verification covered desktop/mobile rendering, failure and retry, reload persistence, settings, empty Explore, SPA routes, history clearing, mobile focus trapping/Escape/restoration, a cross-site iframe session regression, and seven axe WCAG A/AA audits with zero violations. See [verification evidence](docs/VERIFICATION.md) and the genuine captures below.

### Real Agent smoke test

With a valid key in `backend/.env`:

```bash
npm run smoke:agent
```

This submits a real blue-mug product-image request and **may incur fal charges**. It prints actual status, phase, conversation ID, text, pending inputs, errors, and artifact files. It fails unless execution completes with an image artifact. A successful smoke test is still required before marking the live acceptance gate complete.

## Screenshots

These are genuine Chromium captures, not generated mockups.

| Desktop welcome                                                         | Mobile welcome                                                        |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| ![CreatorFlow desktop welcome](docs/screenshots/01-welcome-desktop.png) | ![CreatorFlow mobile welcome](docs/screenshots/05-welcome-mobile.png) |

| Settings                                                          | Honest configuration-failure recovery                                                        |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![CreatorFlow settings](docs/screenshots/03-settings-desktop.png) | ![Saved request after missing FAL_KEY](docs/screenshots/02-honest-configuration-failure.png) |

Additional captures cover [empty Explore](docs/screenshots/04-explore-empty.png) and [mobile navigation](docs/screenshots/06-mobile-navigation.png). **No media-success screenshot is included because no real artifact has been generated.**

## Project structure

```text
frontend/                 React, Vite, Tailwind, Lucide, routes and media UI
  src/components/        Chat, pending-input, layout, common and artifact components
  src/hooks/             Conversation, history, stream recovery and settings state
  src/services/api.ts    Credentialed same-origin HTTP, download and EventSource client
backend/
  src/routes/            Conversation, response/SSE, artifact and settings routes
  src/services/          SDK orchestration, requests, serializers and media handling
  src/storage/           Repository contract and atomic single-process JSON adapter
  src/middleware/        Guest scope, validation, rate limits and public errors
  test/                  Node tests with explicit SDK/HTTP test doubles
shared/                  Isomorphic DTOs, settings and status/URL helpers
docs/                    Product, architecture, roadmap, SDK research and evidence
```

## Local data and security limits

- History is stored in `backend/data/creatorflow.json` by default; set `CREATORFLOW_DATA_FILE` to override it. The directory/file is ignored by Git.
- A random HttpOnly guest cookie scopes records. This is **not authentication** and is not sufficient for a hostile multi-tenant public deployment.
- JSON writes are atomic and mutations are serialized within one process. Use a database adapter before multi-process or cloud deployment.
- Generation and general API rate limits are enabled. There is no general-purpose fal proxy.
- Media downloads require valid HTTPS URLs, disallow redirects, time out upstream requests, and enforce a 25 MB response limit.
- Agent text and direction are rendered as text by React, not injected as HTML.

## Documentation

- [Product engineering decisions](docs/PRODUCT_DECISIONS.md)
- [Architecture and recovery](docs/ARCHITECTURE.md)
- [V1/V2 roadmap](docs/ROADMAP.md)
- [Official SDK research](docs/SDK_RESEARCH.md)
- [Verification evidence and remaining gates](docs/VERIFICATION.md)
- [Implementation checklist](docs/IMPLEMENTATION_CHECKLIST.md)
