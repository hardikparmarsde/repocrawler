import { test } from "node:test";
import assert from "node:assert/strict";
import { groupByRepo, savedIssueStatus } from "../../lib/analysis/saved-issues";

const free = { closed: false, locked: false, assignees: [], linkedOpenPrs: [] };
const none = new Set<number>();

test("a saved issue nobody has is free", () => {
  assert.equal(savedIssueStatus(free, none).kind, "free");
});

test("someone else's PR is named", () => {
  assert.deepEqual(savedIssueStatus({ ...free, linkedOpenPrs: [5, 9] }, none), {
    kind: "taken",
    text: "Open PR for this issue: #5, #9",
  });
});

test("your own tracked PR is not a warning, unless someone else has one too", () => {
  const own = new Set([5]);
  assert.deepEqual(savedIssueStatus({ ...free, linkedOpenPrs: [5] }, own), { kind: "mine", text: "Your PR #5 is open" });
  assert.equal(savedIssueStatus({ ...free, linkedOpenPrs: [5], assignees: ["me"] }, own).kind, "mine");
  assert.deepEqual(savedIssueStatus({ ...free, linkedOpenPrs: [5, 9] }, own), {
    kind: "taken",
    text: "Another open PR for this issue: #9",
  });
});

test("assignees are named, next to any open PR", () => {
  assert.equal(savedIssueStatus({ ...free, assignees: ["ana"] }, none).text, "Assigned to ana");
  assert.equal(
    savedIssueStatus({ ...free, assignees: ["ana"], linkedOpenPrs: [9] }, none).text,
    "Open PR for this issue: #9 · Assigned to ana",
  );
});

test("closed, locked and deleted issues say so, even with your PR open", () => {
  assert.equal(savedIssueStatus({ ...free, closed: true, linkedOpenPrs: [5] }, new Set([5])).text, "This issue is closed");
  assert.equal(savedIssueStatus({ ...free, locked: true }, none).text, "This issue is locked");
  assert.equal(savedIssueStatus(null, none).text, "This issue is deleted or moved");
});

test("rows are grouped by repo whatever the letter case, in order", () => {
  const rows = [
    { owner: "a", repo: "x", n: 1 },
    { owner: "b", repo: "y", n: 2 },
    { owner: "A", repo: "X", n: 3 },
  ];
  assert.deepEqual(groupByRepo(rows).map((g) => g.map((r) => r.n)), [[1, 3], [2]]);
});
