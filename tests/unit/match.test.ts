import { test } from "node:test";
import assert from "node:assert/strict";
import { matchIssues } from "../../lib/analysis/match";
import type { IssueScore, UserProfile } from "../../lib/analysis/types";
import { selected } from "./helpers";

const NOW = Date.parse("2026-12-17T00:00:00Z");
const profile: UserProfile = {
  skills: [
    { skill: "TypeScript", level: 4, isLanguage: true },
    { skill: "React", level: 4, isLanguage: false },
  ],
};
const score = (n: number, over: Partial<IssueScore> = {}): IssueScore => ({
  issueNumber: n,
  difficulty: 2,
  estimatedHours: 3,
  skillTags: ["TypeScript"],
  rationale: "",
  status: "ok",
  ...over,
});

test("skill aliases match: React.js counts as React", () => {
  const [m] = matchIssues([selected(1)], [score(1, { skillTags: ["React.js"] })], profile, NOW);
  assert.ok(m.matchScore > 0.5, `expected a real skill match, got ${m.matchScore}`);
});

test("failed scores are left out of the ranking", () => {
  const out = matchIssues([selected(1), selected(2)], [score(1), score(2, { status: "failed" })], profile, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [1]);
});

test("issues with no activity for 12 months rank below fresh ones", () => {
  const fresh = selected(1, { updatedAt: "2026-12-01T00:00:00Z" });
  const old = selected(2, { updatedAt: "2021-03-01T00:00:00Z" });
  const out = matchIssues([old, fresh], [score(1), score(2)], profile, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [1, 2]);
  assert.equal(out[1].stale, true);
  assert.ok(out[1].ageDays! > 365 * 5);
});

test("stale and near-empty issues rank last whatever their score", () => {
  const hardActive = selected(1);
  const easyStale = selected(2, { labels: ["stale?"] });
  const easyEmpty = selected(3, { needsDetail: true });
  const out = matchIssues(
    [easyEmpty, easyStale, hardActive],
    [score(1, { difficulty: 5, skillTags: ["Rust"] }), score(2, { difficulty: 1 }), score(3, { difficulty: 1 })],
    profile,
    NOW,
  );
  assert.deepEqual(out.map((m) => [m.issue.number, m.rank]), [[1, 1], [2, 2], [3, 3]]);
});

test("a package for a framework the user doesn't know scores low", () => {
  const react = selected(1, { packageName: "react-query", packageFramework: "React" });
  const svelte = selected(2, { packageName: "svelte-query", packageFramework: "Svelte" });
  const out = matchIssues([svelte, react], [score(1), score(2)], profile, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [1, 2]);
  assert.equal(out[1].packageMismatch, true);
  assert.equal(out[0].packageMismatch, false);
});

test("ranks are 1-based and follow the score order", () => {
  const out = matchIssues(
    [selected(1), selected(2)],
    [score(1, { difficulty: 5 }), score(2, { difficulty: 1 })],
    profile,
    NOW,
  );
  assert.deepEqual(out.map((m) => [m.issue.number, m.rank]), [[2, 1], [1, 2]]);
});
