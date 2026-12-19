import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { HttpError } from "./http-error.js";

export function validateBody(schema: ZodType): RequestHandler {
  return (request, _response, next) => {
    const parsed = schema.safeParse(request.body);

    if (!parsed.success) {
      next(
        new HttpError(400, "VALIDATION_ERROR", "Check the highlighted request fields.", {
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        }),
      );
      return;
    }

    request.body = parsed.data;
    next();
  };
}
