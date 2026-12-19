import assert from "node:assert/strict";
import test from "node:test";
import { getMediaUrlState } from "@creatorflow/shared";

const now = Date.parse("2026-01-01T00:00:00.000Z");

test("media URL classification handles HTTPS, expiry, and malformed values", () => {
  assert.equal(
    getMediaUrlState(
      { url: "https://media.example/image.png", urlExpiresAt: "2027-01-01T00:00:00.000Z" },
      now,
    ),
    "valid",
  );
  assert.equal(
    getMediaUrlState(
      { url: "https://media.example/image.png", urlExpiresAt: "2025-01-01T00:00:00.000Z" },
      now,
    ),
    "expired",
  );
  assert.equal(
    getMediaUrlState({ url: "http://media.example/image.png", urlExpiresAt: null }, now),
    "invalid",
  );
  assert.equal(
    getMediaUrlState({ url: "javascript:alert(1)", urlExpiresAt: null }, now),
    "invalid",
  );
  assert.equal(getMediaUrlState({ url: "not a URL", urlExpiresAt: null }, now), "invalid");
  assert.equal(
    getMediaUrlState({ url: "https://media.example/image.png", urlExpiresAt: "unknown" }, now),
    "valid",
    "A valid URL remains previewable when its optional expiry metadata is unavailable",
  );
});
