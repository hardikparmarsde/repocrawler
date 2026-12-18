import { test } from "node:test";
import assert from "node:assert/strict";
import { outsiderStats, type OutsiderPr } from "../../lib/analysis/outsiders";

const NOW = Date.parse("2026-12-19T00:00:00Z");
const pr = (over: Partial<OutsiderPr> = {}): OutsiderPr => ({
  createdAt: "2026-12-01T00:00:00Z",
  closedAt: "2026-12-03T00:00:00Z",
  mergedAt: null,
  firstReplyAt: null,
  ...over,
});

test("counts merged PRs and replies in the window, and shows its dates", () => {
  const merged = pr({ mergedAt: "2026-12-03T00:00:00Z", firstReplyAt: "2026-12-01T10:00:00Z" });
  const s = outsiderStats([...Array.from({ length: 5 }, () => merged), pr({ closedAt: "2026-12-10T00:00:00Z" }), pr({ closedAt: "2026-01-01T00:00:00Z" })], NOW);
  assert.deepEqual([s.merged, s.total, s.answered], [5, 6, 5]);
  assert.deepEqual([s.medianMergeHours, s.medianReplyHours], [48, 10]);
  assert.deepEqual([s.from, s.to], ["2026-12-03T00:00:00Z", "2026-12-10T00:00:00Z"]);
});

test("a merge counts as a response, and few PRs give no median", () => {
  const s = outsiderStats([pr({ mergedAt: "2026-12-02T00:00:00Z" })], NOW);
  assert.deepEqual([s.answered, s.medianMergeHours, s.medianReplyHours], [1, null, null]);
});

test("no PRs at all doesn't crash", () => {
  assert.equal(outsiderStats([], NOW).total, 0);
});
