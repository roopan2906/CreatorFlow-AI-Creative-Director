import { Router } from "express";
import type { RequestHandler } from "express";
import { validateBody } from "../middleware/validate-body.js";
import type { AgentOrchestrationService } from "../services/agent-orchestration.service.js";
import type { ConversationService } from "../services/conversation.service.js";
import { createConversationSchema, submitMessageSchema } from "../validation/schemas.js";
import { requiredParam } from "../utils/params.js";

export function createConversationRoutes(
  conversations: ConversationService,
  orchestration: AgentOrchestrationService,
  generationLimiter: RequestHandler,
): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    response.json(await conversations.list(request.guestId));
  });

  router.post("/", validateBody(createConversationSchema), async (request, response) => {
    response.status(201).json(await conversations.create(request.guestId, request.body.title));
  });

  router.delete("/", async (request, response) => {
    await conversations.clear(request.guestId);
    response.status(204).end();
  });

  router.get("/:conversationId", async (request, response) => {
    response.json(
      await conversations.get(
        request.guestId,
        requiredParam(request.params.conversationId, "conversationId"),
      ),
    );
  });

  router.post(
    "/:conversationId/messages",
    generationLimiter,
    validateBody(submitMessageSchema),
    async (request, response) => {
      response
        .status(202)
        .json(
          await orchestration.submitMessage(
            request.guestId,
            requiredParam(request.params.conversationId, "conversationId"),
            request.body,
          ),
        );
    },
  );

  return router;
}
