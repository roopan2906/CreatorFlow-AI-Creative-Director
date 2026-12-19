# CreatorFlow – AI Creative Director

**From imagination to creation.**

CreatorFlow is planned as a conversational AI creative workspace built with React, TypeScript, and the official fal Agent SDK. It will turn natural-language creative direction into generated media while preserving conversation context for follow-up refinements.

> **Current status: Phase 1 foundation.** The application shells, tooling, backend health endpoint, and pinned SDK integration harness are implemented and locally verified. The full chat and generation workflow is not implemented yet. Live image generation has not been run in this environment because no fal credential is configured.

## Implemented in Phase 1

- npm workspaces for a React frontend and an Express backend.
- React 19, TypeScript 6 in strict mode, Vite 8, and Tailwind CSS 4.
- ESLint 10 with React hooks and TypeScript rules.
- Prettier formatting and ignore rules for credentials, dependencies, builds, and local data.
- A minimal responsive welcome screen; no nonfunctional chat controls are presented yet.
- An Express server bound to `0.0.0.0`, with `GET /api/health` and JSON 404 handling.
- A Vite development proxy for same-origin browser requests to `/api`.
- The official `@fal-ai/client` pinned exactly to `1.11.0-alpha.4` on the backend.
- An offline Agent export/initialization check and a real image-generation smoke script.

## Technology stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **AI:** official fal Agent SDK (`@fal-ai/client@1.11.0-alpha.4`)
- **Development:** npm workspaces, ESLint, Prettier, strict TypeScript

## Prerequisites

- Node.js **22.22 or later** (the SDK guide's recommended runtime)
- npm 10 or later
- For live generation only: a fal API key with the **AGENT** permission preset

The local development runtime used for verification was Node `22.22.3` and npm `10.9.8`.

## Installation

From the repository root:

```bash
npm install
```

To enable live Agent requests, copy the placeholder environment file:

```bash
cp .env.example backend/.env
```

Then edit `backend/.env` locally and replace `FAL_KEY` with your own AGENT-enabled key. You can also copy the file manually. **Never paste the key into chat or commit `backend/.env`.**

The application shells and offline checks do not require a credential.

## Verification commands

```bash
# Strict TypeScript checks for both workspaces
npm run typecheck

# ESLint and Prettier
npm run lint
npm run format:check

# Production builds
npm run build

# Verify the real Agent package export and initialization; makes no generation request
npm run check:agent
```

### Real Agent image-generation smoke test

With a valid key in `backend/.env`:

```bash
npm run smoke:agent
```

This submits a real request for a blue ceramic mug product photograph and **may incur fal charges**. It prints the actual response status, phase, conversation ID, assistant text, pending inputs, errors, and artifact files. It exits unsuccessfully if the Agent requests input, execution does not complete, or no image artifact with a file URL is returned.

Without a key, the script stops before making a network request and explains how to configure `FAL_KEY`.

## Run the applications

Use two terminals from the repository root.

Terminal 1 — backend on port 3001:

```bash
npm run dev:backend
```

Terminal 2 — frontend on port 5173:

```bash
npm run dev:frontend
```

Open the Vite URL printed in the second terminal. Browser API calls use relative `/api` URLs; the Vite server proxies them to the backend. The direct health endpoint is `GET /api/health` on the backend, and the same path works through the frontend proxy.

Both development servers bind to `0.0.0.0`. Vite's development-only host check permits the sandbox preview host; production should use same-origin hosting rather than exposing the Vite development server.

## Project structure

```text
frontend/                  React application and Vite/Tailwind configuration
  src/App.tsx              Minimal Phase 1 welcome screen
  src/main.tsx             React entry point
backend/
  src/app.ts               Express application and health route
  src/server.ts            HTTP server startup and port validation
  src/services/
    fal-agent.service.ts   Only backend module that initializes the fal Agent client
  scripts/
    load-env.mjs           Optional backend/.env loader safe for watch mode
    smoke-agent.ts         Offline export check and real generation smoke test
docs/
  SDK_RESEARCH.md          Official API findings and verification evidence
  IMPLEMENTATION_CHECKLIST.md
.env.example               Placeholder names only; no credentials
```

## Important Phase 1 decisions

- **Exact SDK pin:** the official Agent guides pin `1.11.0-alpha.4`. Package inspection found that the current `latest` and `alpha` dist-tags do not expose the same main-entry Agent API, so upgrading blindly would break the integration.
- **Server-only credentials:** React never imports the fal SDK. The backend reads `FAL_KEY` only in `fal-agent.service.ts`.
- **TypeScript 6.0.3:** the current `typescript-eslint` release declares support for TypeScript `<6.1`; TypeScript 7.1.2 is therefore not used.
- **Optional env loading:** Node 22 watch mode attempted to watch a missing `.env` file when `--env-file-if-exists` was used. The small loader avoids that startup failure without requiring a credential file.
- **No mock generation:** the product contains no simulated Agent responses or static substitute images.

## Current limitations

- Conversational messages, generation routes, streaming, refinement, history, downloads, and media cards are later phases.
- The welcome screen is intentionally minimal until the real SDK workflow is proven.
- Live generation remains unverified until an AGENT-enabled key is supplied locally.
- Local persistence and multi-user authentication are not implemented yet.

## Documentation

- [SDK research and verification](docs/SDK_RESEARCH.md)
- [Running implementation checklist](docs/IMPLEMENTATION_CHECKLIST.md)
