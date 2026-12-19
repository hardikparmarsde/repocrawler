import { test } from "node:test";
import assert from "node:assert/strict";
import { mentionedNumbers, mergedSinceOpened } from "../../lib/analysis/mentioned-prs";
import { matchIssues } from "../../lib/analysis/match";
import { selectIssues } from "../../lib/analysis/select";
import { issue, selected } from "./helpers";

const mentions = (body: string) => mentionedNumbers({ number: 5, body }, "o/r");

test("finds PRs of the same repo named by number or link", () => {
  assert.deepEqual(mentions("Created an issue along with my pr! #12 "), [12]);
  assert.deepEqual(mentions("_Originally posted in https://github.com/O/r/pull/34#pullrequestreview-6319_"), [34]);
  assert.deepEqual(mentions("other/repo#1, https://github.com/other/repo/pull/2, &#39; <!-- #3 --> and itself #5"), []);
});

test("only PRs merged after the issue was opened count", () => {
  const merged = new Map([
    [1, "2026-10-01T00:00:00Z"],
    [2, "2026-11-05T00:00:00Z"],
  ]);
  assert.deepEqual(mergedSinceOpened(issue(5), [1, 2, 3], merged), [2]);
});

test("issues that may be done stay in the list, but last", () => {
  const { issues } = selectIssues([issue(1, { mergedPrs: [9] }), issue(2), issue(3, { title: "[BUG]", body: "" })], []);
  assert.deepEqual(issues.map((i) => i.number), [2, 3, 1]);

  const score = (issueNumber: number, difficulty: 1 | 5) =>
    ({ issueNumber, difficulty, estimatedHours: 1, skillTags: [], rationale: "", status: "ok" }) as const;
  const out = matchIssues(
    [selected(1, { mergedPrs: [9] }), selected(2, { nonTask: "question" }), selected(3)],
    [score(1, 1), score(2, 5), score(3, 5)].map((s) => ({ ...s, skillTags: [] })),
    { skills: [] },
    { ownNames: new Set() },
  );
  assert.deepEqual(out.map((m) => m.issue.number), [3, 2, 1]);
});
