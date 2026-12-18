import { test } from "node:test";
import assert from "node:assert/strict";
import { splitByAvailability, takenReason, type IssueNow } from "../../lib/analysis/still-free";

const free = { closed: false, locked: false, assignees: [], linkedOpenPrs: [] };

test("each way an issue can be taken is recognised", () => {
  assert.equal(takenReason(free), null);
  assert.equal(takenReason({ ...free, closed: true }), "closed");
  assert.equal(takenReason({ ...free, locked: true }), "locked");
  assert.equal(takenReason({ ...free, assignees: ["a"] }), "assigned");
  assert.equal(takenReason({ ...free, linkedOpenPrs: [5] }), "linked_pr");
  assert.equal(takenReason(null), "gone");
});

test("taken issues are removed in order, and unanswered ones are kept", () => {
  const matched = [1, 2, 3].map((number) => ({ issue: { number } }));
  const now = new Map<number, IssueNow>([[1, { ...free, assignees: ["a"] }], [2, free]]);
  const { free: left, taken } = splitByAvailability(matched, now);
  assert.deepEqual(left.map((m) => m.issue.number), [2, 3]);
  assert.deepEqual(taken.map((t) => [t.item.issue.number, t.reason]), [[1, "assigned"]]);
});
