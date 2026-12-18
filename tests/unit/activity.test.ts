import { test } from "node:test";
import assert from "node:assert/strict";
import { isBeginnerLabel, lastHumanActivity, type CommentLite } from "../../lib/github";
import { isStale, isStaleLabel } from "../../lib/analysis/activity";
import { issue } from "./helpers";

const NOW = Date.parse("2026-12-17T00:00:00Z");
const CREATED = "2025-01-01T00:00:00Z";
const human = (createdAt: string, body = "Still happens"): CommentLite => ({ createdAt, body, author: { login: "dev", __typename: "User" } });
const bot = (createdAt: string): CommentLite => ({ createdAt, body: "beep", author: { login: "github-actions", __typename: "Bot" } });

test("bot comments don't count as activity", () => {
  assert.equal(lastHumanActivity(CREATED, [human("2025-12-16T00:00:00Z"), bot("2026-12-16T00:00:00Z")], 2), "2025-12-16T00:00:00Z");
  assert.equal(lastHumanActivity(CREATED, [bot("2026-12-16T00:00:00Z")], 1), CREATED);
  assert.equal(lastHumanActivity(CREATED, [], 0), CREATED);
});

test("a stale notice posted from a person's account doesn't count as activity", () => {
  const notice = human("2026-03-15T00:00:00Z", "This issue has been automatically marked as stale due to one year of inactivity.");
  assert.equal(lastHumanActivity(CREATED, [notice], 1), CREATED);
});

test("when only bots are in view but older comments exist, assume activity up to the oldest one seen", () => {
  assert.equal(lastHumanActivity(CREATED, [bot("2026-10-01T00:00:00Z"), bot("2026-11-01T00:00:00Z")], 9), "2026-10-01T00:00:00Z");
});

test("stale by label, or after a year without a person commenting", () => {
  assert.equal(isStale(issue(1), NOW), false);
  assert.equal(isStale(issue(1, { labels: ["bug", "stale?"] }), NOW), true);
  assert.equal(isStale(issue(1, { updatedAt: "2026-12-16T00:00:00Z", lastHumanActivityAt: "2025-12-16T00:00:00Z" }), NOW), true);
  assert.equal(isStale(issue(1, { updatedAt: "2021-01-01T00:00:00Z" }), NOW), true);
});

test("labels that mean 'not stale' are not stale labels", () => {
  for (const l of ["stale", "Stale", "stale?", "status: stale", "status_stale"]) assert.equal(isStaleLabel(l), true, l);
  for (const l of ["not stale", "no-stale", "never-stale", "bug"]) assert.equal(isStaleLabel(l), false, l);
});

test("'easy close' is not a beginner label", () => {
  assert.equal(isBeginnerLabel("easy close"), false);
  for (const l of ["easy", "good first issue", "help wanted"]) assert.equal(isBeginnerLabel(l), true, l);
});
