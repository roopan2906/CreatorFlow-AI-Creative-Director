import { Router } from "express";
import { HttpError } from "../middleware/http-error.js";
import type { ConversationService } from "../services/conversation.service.js";
import type { MediaService } from "../services/media.service.js";
import { requiredParam } from "../utils/params.js";

export function createArtifactRoutes(
  conversations: ConversationService,
  media: MediaService,
): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    response.json(await conversations.listArtifacts(request.guestId));
  });

  router.get("/:artifactId/download", async (request, response) => {
    const rawIndex = request.query.file ?? "0";
    if (typeof rawIndex !== "string" || !/^\d+$/.test(rawIndex)) {
      throw new HttpError(
        400,
        "INVALID_FILE_INDEX",
        "The file index must be a nonnegative integer.",
      );
    }
    const download = await media.download(
      request.guestId,
      requiredParam(request.params.artifactId, "artifactId"),
      Number(rawIndex),
    );

    response.status(200);
    response.setHeader("Content-Disposition", `attachment; filename="${download.filename}"`);
    response.setHeader("Content-Type", download.file.mimeType);
    response.setHeader("Content-Length", download.bytes.byteLength);
    response.setHeader("Cache-Control", "private, no-store");
    response.send(download.bytes);
  });

  router.get("/:artifactId", async (request, response) => {
    response.json(
      await media.refresh(request.guestId, requiredParam(request.params.artifactId, "artifactId")),
    );
  });

  return router;
}
