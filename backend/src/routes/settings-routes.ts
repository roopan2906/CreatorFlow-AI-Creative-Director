import { Router } from "express";
import type { ConversationService } from "../services/conversation.service.js";
import { validateBody } from "../middleware/validate-body.js";
import { settingsSchema } from "../validation/schemas.js";

export function createSettingsRoutes(conversations: ConversationService): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    response.json(await conversations.getSettings(request.guestId));
  });

  router.put("/", validateBody(settingsSchema), async (request, response) => {
    response.json(await conversations.updateSettings(request.guestId, request.body));
  });

  return router;
}
