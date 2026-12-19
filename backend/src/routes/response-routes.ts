import { isSnapshotStopped, type AgentSnapshotView } from "@creatorflow/shared";
import { Router, type RequestHandler, type Response } from "express";
import { HttpError } from "../middleware/http-error.js";
import { validateBody } from "../middleware/validate-body.js";
import type { AgentOrchestrationService } from "../services/agent-orchestration.service.js";
import { answerSubmissionSchema, cancelResponseSchema } from "../validation/schemas.js";
import { requiredParam } from "../utils/params.js";

function writeSnapshot(response: Response, snapshot: AgentSnapshotView): void {
  if (response.destroyed) {
    return;
  }
  response.write(
    `id: ${snapshot.sequenceNumber}\nevent: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`,
  );
}

function prepareEventStream(response: Response): void {
  response.status(200);
  response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  response.setHeader("Cache-Control", "no-cache, no-transform");
  response.setHeader("Connection", "keep-alive");
  response.setHeader("X-Accel-Buffering", "no");
  response.flushHeaders();
  response.write("retry: 3000\n\n");
}

export function createResponseRoutes(
  orchestration: AgentOrchestrationService,
  generationLimiter: RequestHandler,
): Router {
  const router = Router();

  router.get("/:responseId/events", async (request, response, next) => {
    const responseId = requiredParam(request.params.responseId, "responseId");
    const controller = new AbortController();
    let heartbeat: NodeJS.Timeout | undefined;

    response.on("close", () => {
      if (heartbeat) {
        clearInterval(heartbeat);
      }
      controller.abort();
    });

    try {
      const initial = await orchestration.getResponse(request.guestId, responseId);
      prepareEventStream(response);
      writeSnapshot(response, initial.snapshot);

      if (!isSnapshotStopped(initial.snapshot)) {
        heartbeat = setInterval(() => {
          if (!response.destroyed) {
            response.write(": keep-alive\n\n");
          }
        }, 15_000);

        await orchestration.streamResponse(
          request.guestId,
          responseId,
          controller.signal,
          (snapshot) => writeSnapshot(response, snapshot),
        );
      }

      if (!response.destroyed) {
        response.end();
      }
    } catch (error) {
      if (heartbeat) {
        clearInterval(heartbeat);
      }
      if (controller.signal.aborted || response.destroyed) {
        return;
      }
      if (!response.headersSent) {
        next(error);
        return;
      }

      const publicError =
        error instanceof HttpError
          ? { code: error.code, message: error.message }
          : {
              code: "STREAM_FAILED",
              message: "The response stream disconnected. Reconnect to the saved response.",
            };
      response.write(
        `event: agent_error\ndata: ${JSON.stringify({ error: { ...publicError, responseId } })}\n\n`,
      );
      response.end();
    }
  });

  router.get("/:responseId", async (request, response) => {
    response.json(
      await orchestration.getResponse(
        request.guestId,
        requiredParam(request.params.responseId, "responseId"),
      ),
    );
  });

  router.post(
    "/:responseId/answers",
    generationLimiter,
    validateBody(answerSubmissionSchema),
    async (request, response) => {
      response.json(
        await orchestration.answerInput(
          request.guestId,
          requiredParam(request.params.responseId, "responseId"),
          request.body,
        ),
      );
    },
  );

  router.post(
    "/:responseId/cancel",
    generationLimiter,
    validateBody(cancelResponseSchema),
    async (request, response) => {
      response.json(
        await orchestration.cancelResponse(
          request.guestId,
          requiredParam(request.params.responseId, "responseId"),
          request.body.commandId,
        ),
      );
    },
  );

  return router;
}
