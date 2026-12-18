import { test } from "node:test";
import assert from "node:assert/strict";
import { isBeginnerLabel } from "../../lib/github";
import { blockingLabel, hasLabel } from "../../lib/analysis/labels";
import { selectIssues } from "../../lib/analysis/select";
import { issue } from "./helpers";

const blocked = (label: string, description?: string) =>
  blockingLabel({ labels: [label], labelDescriptions: description ? { [label]: description } : {} }) !== null;

test("labels that mean 'not yet' are found in real projects' spellings", () => {
  for (const l of [
    "needs-decision", "Needs Decision - Include Feature", "needs-design", "need reproduction", "more-info-needed",
    "status: triage", "pending triage", "on hold", "status: blocked", "waiting for 👍", "wontfix", "p2-to-be-discussed", "RFC",
  ]) assert.equal(blocked(l), true, l);
});

test("work, area and welcome labels don't block", () => {
  for (const l of ["bug", "help wanted", "accepted", "needs tests", "ai: triaged", "design", "module:preprocessing", "p3-downstream-blocker"]) {
    assert.equal(blocked(l), false, l);
  }
});

test("a label's description decides when the name is ambiguous", () => {
  assert.equal(blocked("core", "This issue is not accepting PRs from outside contributors"), true);
  assert.equal(blocked("core", "Related to core functionality of Ruff"), false);
  assert.equal(blocked("help wanted candidate", "Issue may be marked as help-wanted but not yet ready to accept PR"), true);
});

test("labels inviting PRs are recognised, candidates are not", () => {
  assert.equal(isBeginnerLabel("ready to take"), true);
  assert.equal(isBeginnerLabel("✅ accepted-PRs-welcome"), true);
  assert.equal(isBeginnerLabel("help wanted candidate"), false);
});

test("a guide's label name matches the repo's spelling", () => {
  assert.equal(hasLabel({ labels: ["type: help-wanted"] }, "help wanted"), true);
  assert.equal(hasLabel({ labels: ["help wanted candidate"] }, "help wanted"), false);
});

test("blocked issues don't take a slot from ready ones", () => {
  const { issues } = selectIssues([issue(1, { labels: ["needs-design"] }), issue(2), issue(3)], [], [], 2);
  assert.deepEqual(issues.map((i) => i.number).sort(), [2, 3]);
});
