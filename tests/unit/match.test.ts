import { test } from "node:test";
import assert from "node:assert/strict";
import { matchIssues } from "../../lib/analysis/match";
import type { IssueScore, UserProfile } from "../../lib/analysis/types";
import { selected } from "./helpers";

const NOW = Date.parse("2026-12-17T00:00:00Z");
const NO_NAMES = { ownNames: new Set<string>() };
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
  const [m] = matchIssues([selected(1)], [score(1, { skillTags: ["React.js"] })], profile, NO_NAMES, NOW);
  assert.ok(m.matchScore > 0.5, `expected a real skill match, got ${m.matchScore}`);
});

test("failed scores are left out of the ranking", () => {
  const out = matchIssues([selected(1), selected(2)], [score(1), score(2, { status: "failed" })], profile, NO_NAMES, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [1]);
});

test("issues with no activity for 12 months rank below fresh ones", () => {
  const fresh = selected(1, { updatedAt: "2026-12-01T00:00:00Z" });
  const old = selected(2, { updatedAt: "2021-03-01T00:00:00Z" });
  const out = matchIssues([old, fresh], [score(1), score(2)], profile, NO_NAMES, NOW);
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
    NO_NAMES,
    NOW,
  );
  assert.deepEqual(out.map((m) => [m.issue.number, m.rank]), [[1, 1], [2, 2], [3, 3]]);
});

test("a package for a framework the user doesn't know scores low", () => {
  const react = selected(1, { packageName: "react-query", packageFramework: "React" });
  const svelte = selected(2, { packageName: "svelte-query", packageFramework: "Svelte" });
  const out = matchIssues([svelte, react], [score(1), score(2)], profile, NO_NAMES, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [1, 2]);
  assert.equal(out[1].packageMismatch, true);
  assert.equal(out[0].packageMismatch, false);
});

test("ranks are 1-based and follow the score order", () => {
  const out = matchIssues(
    [selected(1), selected(2)],
    [score(1, { difficulty: 5 }), score(2, { difficulty: 1 })],
    profile,
    NO_NAMES,
    NOW,
  );
  assert.deepEqual(out.map((m) => [m.issue.number, m.rank]), [[2, 1], [1, 2]]);
});

test("general topics and the project's own name don't lower the skill match", () => {
  const own = { ownNames: new Set(["drizzleorm"]) };
  const plain = score(1, { skillTags: ["TypeScript"] });
  const padded = score(2, { skillTags: ["TypeScript", "Testing", "ORM", "Drizzle ORM"] });
  const [a, b] = matchIssues([selected(1), selected(2)], [plain, padded], profile, own, NOW);
  assert.equal(a.matchScore, b.matchScore);
});

test("a missing real skill still lowers the match, and a general topic the user lists still counts", () => {
  const tags = (n: number, skillTags: string[]) => score(n, { skillTags });
  const issues = [selected(1), selected(2)];
  const missing = matchIssues(issues, [tags(1, ["TypeScript"]), tags(2, ["TypeScript", "Rust"])], profile, NO_NAMES, NOW);
  assert.deepEqual(missing.map((m) => m.issue.number), [1, 2]);
  assert.ok(missing[0].matchScore > missing[1].matchScore);

  const tester: UserProfile = { skills: [{ skill: "Testing", level: 5, isLanguage: false }] };
  const [m] = matchIssues([selected(1)], [tags(1, ["Testing"])], tester, NO_NAMES, NOW);
  assert.ok(m.matchScore > 0.8, `expected Testing to count, got ${m.matchScore}`);
});

test("questions and umbrella issues rank after everything else", () => {
  const out = matchIssues(
    [selected(1, { nonTask: "question" }), selected(2, { nonTask: "umbrella" }), selected(3, { needsDetail: true }), selected(4)],
    [score(1, { difficulty: 1 }), score(2, { difficulty: 1 }), score(3), score(4, { difficulty: 5, skillTags: ["Rust"] })],
    profile,
    NO_NAMES,
    NOW,
  );
  assert.deepEqual(out.map((m) => m.issue.number), [4, 3, 1, 2]);
});

test("issues not ready for a PR rank below ready ones", () => {
  const out = matchIssues(
    [selected(1, { blockedBy: "needs-design" }), selected(2), selected(3, { labels: ["help wanted"] })],
    [score(1, { difficulty: 1 }), score(2, { difficulty: 1 }), score(3, { difficulty: 5 })],
    profile,
    { ...NO_NAMES, requiredLabel: "help-wanted" },
    NOW,
  );
  assert.equal(out[0].issue.number, 3);
  assert.equal(out[0].missingLabel, null);
  assert.equal(out.find((m) => m.issue.number === 2)!.missingLabel, "help-wanted");
});

test("issues the AI says ask for no change are listed last, as not a task", () => {
  const out = matchIssues([selected(1), selected(2)], [score(1, { notATask: true, difficulty: 1 }), score(2, { difficulty: 4 })], profile, NO_NAMES, NOW);
  assert.deepEqual(out.map((m) => m.issue.number), [2, 1]);
  assert.equal(out[1].nonTask, "not_a_task");
  assert.equal(out[0].nonTask, null);
});
