import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRateLimitStatus, formatResetTime, WINDOW_MS } from "../../lib/rate-limit-core";

test("no limit configured means never limited", () => {
  const s = computeRateLimitStatus(50, new Date(), null);
  assert.equal(s.isLimited, false);
  assert.equal(s.limit, null);
  assert.equal(s.remaining, null);
});

test("limit reached when used equals the limit", () => {
  assert.equal(computeRateLimitStatus(2, null, 3).isLimited, false);
  assert.equal(computeRateLimitStatus(3, new Date(), 3).isLimited, true);
  assert.equal(computeRateLimitStatus(5, new Date(), 3).remaining, 0);
});

test("window resets 24h after the oldest request", () => {
  const oldest = new Date("2026-12-17T08:00:00Z");
  const s = computeRateLimitStatus(3, oldest, 3);
  assert.equal(s.resetsAt!.getTime(), oldest.getTime() + WINDOW_MS);
});

test("reset time formatting", () => {
  const now = Date.parse("2026-12-17T00:00:00Z");
  assert.equal(formatResetTime(null, now), null);
  assert.equal(formatResetTime(new Date(now - 1), now), "now");
  assert.equal(formatResetTime(new Date(now + 45 * 60_000), now), "45m");
  assert.equal(formatResetTime(new Date(now + 2 * 3_600_000), now), "2h");
  assert.equal(formatResetTime(new Date(now + 3 * 3_600_000 + 5 * 60_000), now), "3h 5m");
});
