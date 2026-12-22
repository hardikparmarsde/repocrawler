import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyRules, type RepoRules } from "../../lib/analysis/rules";

// synthesize.ts loads the AI clients, which check these settings.
process.env.DATABASE_URL ??= "postgresql://u:p@localhost/db";
process.env.AUTH_SECRET ??= "a".repeat(32);
process.env.AUTH_GITHUB_ID ??= "x";
process.env.AUTH_GITHUB_SECRET ??= "x";
const load = () => import("../../lib/analysis/synthesize");

const base = { difficulty: 1, estimated_hours: 0.5, skill_tags: ["Docs"], rationale: "" };

test("an issue is marked not a task only when the AI says so", async () => {
  const { toIssueScore } = await load();
  assert.equal(toIssueScore(1, { ...base, is_task: false }).notATask, true);
  assert.equal(toIssueScore(1, { ...base, is_task: true }).notATask, undefined);
  assert.equal(toIssueScore(1, base).notATask, undefined, "older or partial answers count as tasks");
});

test("conventions come from the quoted guide rules, not the summary step", async () => {
  const { normalizeConventions } = await load();
  const source = { path: "CONTRIBUTING.md", url: "https://x/CONTRIBUTING.md", truncated: false };
  const rules: RepoRules = {
    ...emptyRules("no_sources", []),
    status: "ok",
    conventions: { tests: { text: "Run pnpm test and make sure it passes", quote: "Run the tests", source } },
  };
  const fromSummary = { pr_title_format: "feat: x", commit_style: "squash", tests_required: "not stated", local_dev_command: "pnpm dev" };
  const c = normalizeConventions(fromSummary, rules);
  assert.equal(c.testsRequired, "Run pnpm test and make sure it passes");
  assert.equal(c.prTitleFormat, "not stated", "the summary step's guess is not used");
  assert.equal(c.commitStyle, "not stated");
  assert.equal(c.localDevCommand, "pnpm dev");
  assert.equal(normalizeConventions(fromSummary, null).commitStyle, "squash", "older analyses keep what they had");
});
