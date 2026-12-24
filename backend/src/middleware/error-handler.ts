import type { ErrorRequestHandler } from "express";
import { AgentRequestError } from "@fal-ai/client";
import { HttpError } from "./http-error.js";

export const errorHandler: ErrorRequestHandler = (error, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...error.details,
      },
    });
    return;
  }

  if (error instanceof AgentRequestError) {
    response.status(error.status && error.status < 500 ? error.status : 502).json({
      error: {
        code: "AGENT_REQUEST_FAILED",
        message: error.message,
        status: error.status,
        responseId: error.responseId,
      },
    });
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "The request body contains invalid JSON.",
      },
    });
    return;
  }

  const message = error instanceof Error ? error.message : "Unknown server error";
  console.error(`[${request.method} ${request.path}] ${message}`);
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  });
};
