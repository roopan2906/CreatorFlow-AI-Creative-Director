import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express, { type Express } from "express";
import type { AgentClient } from "@fal-ai/client";
import { errorHandler } from "./middleware/error-handler.js";
import { guestSession } from "./middleware/guest-session.js";
import { createRateLimiters } from "./middleware/rate-limiters.js";
import { createArtifactRoutes } from "./routes/artifact-routes.js";
import { createConversationRoutes } from "./routes/conversation-routes.js";
import { createResponseRoutes } from "./routes/response-routes.js";
import { createSettingsRoutes } from "./routes/settings-routes.js";
import { AgentOrchestrationService } from "./services/agent-orchestration.service.js";
import { ConversationService } from "./services/conversation.service.js";
import { getFalAgent } from "./services/fal-agent.service.js";
import { MediaService } from "./services/media.service.js";
import { conversationStore } from "./storage/index.js";
import type { ConversationStore } from "./storage/types.js";

export interface AppOptions {
  store?: ConversationStore;
  getAgentClient?: () => AgentClient;
  disableRateLimits?: boolean;
  /** Built React assets. Pass false in API-only tests or deployments. */
  frontendDist?: string | false;
}

const DEFAULT_FRONTEND_DIST = fileURLToPath(new URL("../../frontend/dist", import.meta.url));

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const store = options.store ?? conversationStore;
  const getAgentClient = options.getAgentClient ?? getFalAgent;
  const conversations = new ConversationService(store);
  const orchestration = new AgentOrchestrationService(store, getAgentClient);
  const media = new MediaService(store, getAgentClient);
  const limiters = createRateLimiters(options.disableRateLimits);

  app.disable("x-powered-by");
  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }
  app.use(express.json({ limit: "32kb" }));
  app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", guestSession, limiters.general);
  app.use(
    "/api/conversations",
    createConversationRoutes(conversations, orchestration, limiters.generation),
  );
  app.use("/api/responses", createResponseRoutes(orchestration, limiters.generation));
  app.use("/api/artifacts", createArtifactRoutes(conversations, media));
  app.use("/api/settings", createSettingsRoutes(conversations));

  app.use("/api", (_request, response) => {
    response.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "The requested API route does not exist.",
      },
    });
  });

  const frontendDist =
    options.frontendDist === undefined ? DEFAULT_FRONTEND_DIST : options.frontendDist;
  if (frontendDist && existsSync(frontendDist)) {
    app.use(
      express.static(frontendDist, {
        index: false,
        maxAge: process.env.NODE_ENV === "production" ? "1h" : 0,
      }),
    );
    app.use((request, response, next) => {
      if ((request.method !== "GET" && request.method !== "HEAD") || !request.accepts("html")) {
        next();
        return;
      }
      response.sendFile("index.html", { root: frontendDist }, (error) => {
        if (error) {
          next(error);
        }
      });
    });
  }

  app.use((_request, response) => {
    response.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "The requested route does not exist.",
      },
    });
  });
  app.use(errorHandler);

  return app;
}
