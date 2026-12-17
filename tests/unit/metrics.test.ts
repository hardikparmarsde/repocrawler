import { test } from "node:test";
import assert from "node:assert/strict";
import { mean, precisionAtK, recallAtK, scoreRepo } from "../../lib/eval/metrics";

test("precision@3 counts picked issues in the top 3", () => {
  assert.equal(precisionAtK([1, 2, 3, 4], [2, 4], 3), 1 / 3);
  assert.equal(precisionAtK([1, 2, 3], [1, 2, 3], 3), 1);
});

test("no results scores 0, and short lists still divide by k", () => {
  assert.equal(precisionAtK([], [1, 2], 3), 0);
  assert.equal(precisionAtK([1], [1], 3), 1 / 3);
});

test("recall@10 is the share of picks found", () => {
  assert.equal(recallAtK([1, 2, 3], [1, 9], 10), 0.5);
  assert.equal(recallAtK([], [1], 10), 0);
  assert.equal(recallAtK([1], [], 10), null);
});

test("repos without picks are left out (null), not scored as 0 or 100", () => {
  assert.equal(scoreRepo([1, 2, 3], []), null);
  assert.deepEqual(scoreRepo([], [5]), { precisionAt3: 0, recallAt10: 0 });
});

test("mean ignores nothing and handles empty", () => {
  assert.equal(mean([]), null);
  assert.equal(mean([0, 1]), 0.5);
});
