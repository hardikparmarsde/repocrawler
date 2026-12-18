import { test } from "node:test";
import assert from "node:assert/strict";
import { reusableScores } from "../../lib/analysis/reuse";
import type { SelectedIssue } from "../../lib/analysis/select";
import { PROMPT_VERSION, type FinalAnalysis, type IssueScore } from "../../lib/analysis/types";
import { selected } from "./helpers";

const score = (n: number, over: Partial<IssueScore> = {}): IssueScore => ({
  issueNumber: n,
  difficulty: 2,
  estimatedHours: 2,
  skillTags: ["React"],
  rationale: "",
  status: "ok",
  ...over,
});

function analysis(issues: SelectedIssue[], over: { version?: string; score?: Partial<IssueScore> } = {}) {
  return {
    version: over.version ?? PROMPT_VERSION,
    matched: issues.map((issue, i) => ({ issue, score: score(issue.number, over.score), matchScore: 0.5, rank: i + 1 })),
  } as FinalAnalysis;
}

const reused = (previous: FinalAnalysis | null, issues: SelectedIssue[]) => [...reusableScores(previous, issues).keys()];

test("unchanged issues keep their score, new ones are scored", () => {
  assert.deepEqual(reused(analysis([selected(1), selected(2)]), [selected(1), selected(2), selected(3)]), [1, 2]);
  assert.deepEqual(reusableScores(analysis([selected(1)]), [selected(1)]).get(1), score(1));
});

test("new comments don't matter, but edited text, labels or package do", () => {
  const previous = analysis([selected(1, { labels: ["a", "b"] })]);
  assert.deepEqual(reused(previous, [selected(1, { labels: ["b", "a"], commentsCount: 9 })]), [1]);
  assert.deepEqual(reused(previous, [selected(1, { labels: ["a", "b"], body: "changed" })]), []);
  assert.deepEqual(reused(previous, [selected(1, { labels: ["a", "b"], title: "changed" })]), []);
  assert.deepEqual(reused(previous, [selected(1, { labels: ["a"] })]), []);
  assert.deepEqual(reused(previous, [selected(1, { labels: ["a", "b"], packageName: "x" })]), []);
});

test("nothing is reused without an earlier result, from other prompts, or from failed scores", () => {
  assert.deepEqual(reused(null, [selected(1)]), []);
  assert.deepEqual(reused(analysis([selected(1)], { version: "v1" }), [selected(1)]), []);
  assert.deepEqual(reused(analysis([selected(1)], { score: { status: "failed" } }), [selected(1)]), []);
  assert.deepEqual(reused(analysis([selected(1)], { score: { status: undefined } }), [selected(1)]), []);
});
