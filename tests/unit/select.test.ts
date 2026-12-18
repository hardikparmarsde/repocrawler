import { test } from "node:test";
import assert from "node:assert/strict";
import { describeHidden, descriptionQuality, explainEmptySelection, selectIssues } from "../../lib/analysis/select";
import { issue } from "./helpers";

const GFI = ["good first issue"];
const NOW = Date.parse("2026-12-17T00:00:00Z");

test("labelled issues come first, then recent unlabelled ones fill up to the cap", () => {
  const candidates = [
    issue(1, { updatedAt: "2026-12-10T00:00:00Z" }),
    issue(2, { labels: ["good first issue"], updatedAt: "2026-01-01T00:00:00Z" }),
    issue(3, { updatedAt: "2026-12-11T00:00:00Z" }),
  ];
  const { issues, report } = selectIssues(candidates, GFI, [], 15);
  assert.deepEqual(issues.map((i) => i.number), [2, 3, 1]);
  assert.equal(issues[0].source, "labelled");
  assert.equal(issues[1].source, "ai-estimated");
  assert.equal(report.labelledKept, 1);
});

test("cap applies after filtering, so skipped issues don't use up slots", () => {
  const candidates = [
    ...Array.from({ length: 10 }, (_, i) => issue(100 + i, { assignees: ["dev"] })),
    ...Array.from({ length: 20 }, (_, i) => issue(200 + i)),
  ];
  const { issues, report } = selectIssues(candidates, GFI, [], 15);
  assert.equal(issues.length, 15);
  assert.ok(issues.every((i) => i.number >= 200));
  assert.equal(report.skipped.assigned, 10);
});

test("only locked, assigned and linked-PR issues are skipped; near-empty ones are kept last", () => {
  const candidates = [
    issue(1, { locked: true }),
    issue(2, { assignees: ["a"] }),
    issue(3, { linkedOpenPrs: [7686] }),
    issue(4, { title: "[BUG]", body: "" }),
    issue(5),
  ];
  const { issues, report } = selectIssues(candidates, GFI);
  assert.deepEqual(issues.map((i) => [i.number, i.needsDetail]), [[5, false], [4, true]]);
  assert.deepEqual(report.skipped, { locked: 1, assigned: 1, linkedPr: 1 });
  assert.equal(
    describeHidden(report),
    "3 of 5 issues checked are hidden: 1 already has an open PR, 1 is assigned to someone, 1 is locked.",
  );
  assert.equal(report.checked, 5);
});

test("stale issues go after active ones, even when labelled, and don't take their slots", () => {
  const candidates = [
    issue(1, { labels: ["good first issue", "stale"] }),
    issue(2, { lastHumanActivityAt: "2025-06-01T00:00:00Z" }),
    issue(3),
    issue(4),
  ];
  assert.deepEqual(selectIssues(candidates, GFI, [], 15, NOW).issues.map((i) => i.number), [3, 4, 1, 2]);
  assert.deepEqual(selectIssues(candidates, GFI, [], 2, NOW).issues.map((i) => i.number), [3, 4]);
});

test("a repo with only stale issues still shows them", () => {
  const { issues } = selectIssues([issue(1, { labels: ["stale"] })], GFI, [], 15, NOW);
  assert.deepEqual(issues.map((i) => i.number), [1]);
});

test("duplicate candidates are counted once", () => {
  const { report } = selectIssues([issue(1), issue(1), issue(2)], GFI);
  assert.equal(report.checked, 2);
});

test("description quality ignores template scaffolding", () => {
  assert.equal(descriptionQuality({ title: "[BUG]", body: "" }), "none");
  assert.equal(
    descriptionQuality({ title: "[BUG]", body: "### Describe the bug\n<!-- describe it -->\n### Steps\n- [ ] I searched" }),
    "none",
  );
  assert.equal(descriptionQuality({ title: "Dark mode toggle resets on reload", body: "" }), "thin");
  assert.equal(descriptionQuality(issue(1)), "ok");
});

test("monorepo package is attached to selected issues", () => {
  const { issues } = selectIssues([issue(1, { title: "[svelte-query] store not reactive" })], GFI, ["react-query", "svelte-query"]);
  assert.equal(issues[0].packageName, "svelte-query");
  assert.equal(issues[0].packageFramework, "Svelte");
});

test("empty selection is explained in plain words", () => {
  const candidates = [
    ...Array.from({ length: 19 }, (_, i) => issue(i + 1, { linkedOpenPrs: [999] })),
    issue(50, { assignees: ["x"] }),
    issue(51, { assignees: ["y"] }),
    issue(52, { locked: true }),
  ];
  const { issues, report } = selectIssues(candidates, GFI);
  assert.equal(issues.length, 0);
  assert.equal(
    explainEmptySelection(report),
    "22 issues checked, 19 already have an open PR, 2 are assigned to someone, 1 is locked.",
  );
});
