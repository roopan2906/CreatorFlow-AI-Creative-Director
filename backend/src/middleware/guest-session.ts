import { randomBytes } from "node:crypto";
import type { RequestHandler } from "express";

const COOKIE_NAME = "creatorflow_guest";
const GUEST_ID_PATTERN = /^[a-f0-9]{64}$/;

function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const [key, ...valueParts] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(valueParts.join("="));
      } catch {
        return null;
      }
    }
  }

  return null;
}

/**
 * MVP guest scoping, not user authentication. Random owner IDs prevent casual
 * cross-guest access; a public multi-tenant deployment still needs real auth.
 */
export const guestSession: RequestHandler = (request, response, next) => {
  const existingId = readCookie(request.headers.cookie, COOKIE_NAME);
  const guestId =
    existingId && GUEST_ID_PATTERN.test(existingId) ? existingId : randomBytes(32).toString("hex");

  if (guestId !== existingId) {
    response.cookie(COOKIE_NAME, guestId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: "/",
    });
  }

  request.guestId = guestId;
  next();
};
