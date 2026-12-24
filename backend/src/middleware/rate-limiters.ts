import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

const passThrough: RequestHandler = (_request, _response, next) => next();

function tooManyRequests(_request: unknown, response: Parameters<RequestHandler>[1]): void {
  response.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests. Wait a little before trying again.",
    },
  });
}

export function createRateLimiters(disabled = false): {
  general: RequestHandler;
  generation: RequestHandler;
} {
  if (disabled) {
    return { general: passThrough, generation: passThrough };
  }

  const general = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => request.guestId,
    handler: tooManyRequests,
  });

  const generation = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => request.guestId,
    handler: tooManyRequests,
  });

  return { general, generation };
}
