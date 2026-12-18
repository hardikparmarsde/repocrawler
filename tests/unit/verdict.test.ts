import { test } from "node:test";
import assert from "node:assert/strict";
import { asInherited, isNotFoundError, type PrLite } from "../../lib/github";
import { ruleSources, verifyRules } from "../../lib/analysis/rules";
import { contributionVerdict, recentMerges } from "../../lib/analysis/verdict";

test("a GitHub setting wins over what the guide says", () => {
  const guide = { policy: "open" as const };
  const status = (meta: Parameters<typeof contributionVerdict>[0]) => contributionVerdict(meta, guide).status;
  assert.equal(status({ isArchived: true, pullRequestPolicy: "ALL" }), "archived");
  assert.equal(status({ pullRequestsEnabled: false }), "prs_off");
  assert.equal(status({ pullRequestsEnabled: true, pullRequestPolicy: "COLLABORATORS_ONLY" }), "collaborators_only");
  assert.equal(contributionVerdict({ isArchived: true }, guide).canOpenPr, false);
});

test("PRs open to all on GitHub doesn't mean the guide allows them", () => {
  const meta = { isArchived: false, pullRequestsEnabled: true, pullRequestPolicy: "ALL" };
  assert.equal(contributionVerdict(meta, { policy: "maintainers_only" }).canOpenPr, false);
  assert.equal(contributionVerdict(meta, { policy: "discuss_first" }).status, "discuss_first");
  const unknown = contributionVerdict(meta, null);
  assert.deepEqual([unknown.status, unknown.basis, unknown.canOpenPr], ["unknown", "none", true]);
});

test("older analyses without the settings fall back to the guide", () => {
  assert.equal(contributionVerdict({}, { policy: "open" }).status, "open");
});

test("inherited files link to the owner's repo and still back up a policy", () => {
  const text = "Start a discussion first, and open a PR only when asked.";
  const contributing = asInherited({ path: "CONTRIBUTING.md", text, truncated: false }, "fastapi", "main");
  const docs = { readme: null, contributing, prTemplate: null, aiPolicy: null };
  const sources = ruleSources(docs, () => "wrong");
  assert.equal(sources[0].url, "https://github.com/fastapi/.github/blob/main/CONTRIBUTING.md");
  const rules = verifyRules({ policy: "discuss_first", policy_quote: text, policy_source: sources[0].path }, sources, docs);
  assert.equal(rules.policy, "discuss_first");
  assert.equal(rules.policyEvidence?.source.inheritedFrom, "fastapi/.github");
});

test("recent merges skip bots and old PRs, and say when the count may be higher", () => {
  const now = Date.parse("2026-12-19T00:00:00Z");
  const pr = (mergedAt: string, authorIsBot = false): PrLite => ({
    number: 1, title: "", createdAt: mergedAt, mergedAt, authorLogin: "a", authorIsBot, labels: [],
  });
  const prs = [pr("2026-12-18T00:00:00Z"), pr("2026-12-10T00:00:00Z", true), pr("2026-10-01T00:00:00Z")];
  assert.deepEqual(recentMerges(prs, now, 100), { count: 1, capped: false });
  assert.deepEqual(recentMerges(prs.slice(0, 2), now, 2), { count: 1, capped: true });
});

test("only a missing repo counts as not found, not a rate limit or access error", () => {
  assert.equal(isNotFoundError({ errors: [{ type: "NOT_FOUND" }] }), true);
  assert.equal(isNotFoundError({ errors: [{ type: "RATE_LIMITED" }] }), false);
  assert.equal(isNotFoundError(new Error("network down")), false);
});

test("a guide we failed to read is never reported as 'no restriction'", () => {
  const v = contributionVerdict({ pullRequestPolicy: "ALL" }, { policy: "unknown", status: "failed" });
  assert.match(v.label, /couldn't read/);
  assert.match(contributionVerdict({ pullRequestPolicy: "ALL" }, { policy: "unknown", status: "ok" }).label, /No restriction found/);
});
