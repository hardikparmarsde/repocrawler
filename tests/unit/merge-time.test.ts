import { test } from "node:test";
import assert from "node:assert/strict";
import { categorizePr, computeMergeTimes, formatDuration, median } from "../../lib/analysis/merge-time";
import type { PrLite } from "../../lib/github";

function pr(hours: number, over: Partial<PrLite> = {}): PrLite {
  const created = Date.parse("2026-12-01T00:00:00Z");
  return {
    number: Math.floor(Math.random() * 1e6),
    title: "feat: add thing",
    createdAt: new Date(created).toISOString(),
    mergedAt: new Date(created + hours * 3_600_000).toISOString(),
    authorLogin: "dev",
    authorIsBot: false,
    labels: [],
    ...over,
  };
}

test("median of odd and even lists", () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test("fewer than 5 PRs gives 'not enough data'", () => {
  const t = computeMergeTimes([pr(1), pr(2), pr(3), pr(4)]);
  assert.equal(t.overall.medianHours, null);
  assert.equal(t.overall.sampleSize, 4);
  assert.equal(formatDuration(t.overall.medianHours), "not enough data");
});

test("median comes from real PR timestamps and ignores bots", () => {
  const prs = [pr(10), pr(20), pr(30), pr(40), pr(50), pr(0.1, { authorIsBot: true }), pr(0.1, { authorIsBot: true })];
  const t = computeMergeTimes(prs);
  assert.equal(t.overall.medianHours, 30);
  assert.equal(t.overall.sampleSize, 5);
});

test("PRs are bucketed by conventional prefix or label", () => {
  assert.equal(categorizePr({ title: "docs: fix typo", labels: [] }), "docs");
  assert.equal(categorizePr({ title: "fix(core): crash", labels: [] }), "bugfix");
  assert.equal(categorizePr({ title: "Add button", labels: ["enhancement"] }), "feature");
  assert.equal(categorizePr({ title: "Bump deps", labels: [] }), null);
});

test("durations read naturally", () => {
  assert.equal(formatDuration(0.5), "under 1 hour");
  assert.equal(formatDuration(30), "30 hours");
  assert.equal(formatDuration(24 * 5), "5 days");
  assert.equal(formatDuration(24 * 30), "4 weeks");
});
