import type { IssueLite } from "@/lib/github";
import { detectPackage, packageFramework } from "./packages";

export const ISSUE_CAP = 15;

export type SelectionSource = "labelled" | "ai-estimated";

export interface SelectedIssue extends IssueLite {
  source: SelectionSource;
  thinDescription: boolean;
  packageName: string | null;
  packageFramework: string | null;
}

export interface SelectionReport {
  checked: number;
  kept: number;
  labelledKept: number;
  skipped: {
    locked: number;
    assigned: number;
    linkedPr: number;
    noDescription: number;
  };
}

const TEMPLATE_LINE = /^\s*(#{1,6}\s.*|[-*]\s*\[[ xX]\].*|>.*|---+|\*\*[^*]+\*\*:?\s*|_No response_)\s*$/;

/** Issue text with template scaffolding (comments, headings, checkboxes) removed. */
export function usefulText(issue: Pick<IssueLite, "title" | "body">): { title: string; body: string } {
  const title = issue.title.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
  const body = issue.body
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((line) => !TEMPLATE_LINE.test(line))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return { title, body };
}

/** "none": nothing to work from, skip it. "thin": usable title but little detail. */
export function descriptionQuality(issue: Pick<IssueLite, "title" | "body">): "ok" | "thin" | "none" {
  const { title, body } = usefulText(issue);
  if (title.length < 10 || title.length + body.length < 30) return "none";
  if (body.length < 80) return "thin";
  return "ok";
}

/**
 * Pick up to `cap` issues worth suggesting. Issues with a beginner-friendly label
 * come first; if there are fewer than `cap` of those, recently updated issues
 * without such labels fill the rest. Locked, assigned, already-linked-to-an-open-PR
 * and empty issues are skipped. The cap applies after filtering.
 */
export function selectIssues(
  candidates: IssueLite[],
  beginnerLabels: string[],
  packages: string[] = [],
  cap = ISSUE_CAP,
): { issues: SelectedIssue[]; report: SelectionReport } {
  const beginner = new Set(beginnerLabels.map((l) => l.toLowerCase()));
  const isLabelled = (i: IssueLite) => i.labels.some((l) => beginner.has(l.toLowerCase()));
  const byUpdated = (a: IssueLite, b: IssueLite) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);

  const unique = new Map<number, IssueLite>();
  for (const c of candidates) if (!unique.has(c.number)) unique.set(c.number, c);
  const all = [...unique.values()];
  const ordered = [...all.filter(isLabelled).sort(byUpdated), ...all.filter((i) => !isLabelled(i)).sort(byUpdated)];

  const report: SelectionReport = {
    checked: ordered.length,
    kept: 0,
    labelledKept: 0,
    skipped: { locked: 0, assigned: 0, linkedPr: 0, noDescription: 0 },
  };
  const issues: SelectedIssue[] = [];

  for (const issue of ordered) {
    if (issue.locked) { report.skipped.locked++; continue; }
    if ((issue.assignees ?? []).length > 0) { report.skipped.assigned++; continue; }
    if ((issue.linkedOpenPrs ?? []).length > 0) { report.skipped.linkedPr++; continue; }
    const quality = descriptionQuality(issue);
    if (quality === "none") { report.skipped.noDescription++; continue; }
    if (issues.length >= cap) continue;

    const labelled = isLabelled(issue);
    const packageName = detectPackage(issue, packages);
    issues.push({
      ...issue,
      source: labelled ? "labelled" : "ai-estimated",
      thinDescription: quality === "thin",
      packageName,
      packageFramework: packageName ? packageFramework(packageName) : null,
    });
    if (labelled) report.labelledKept++;
  }
  report.kept = issues.length;
  return { issues, report };
}

/** Plain-English reason when no issues survived selection, e.g. "22 issues checked, 19 already have a PR". */
export function explainEmptySelection(r: SelectionReport): string {
  if (r.checked === 0) return "This repo has no open issues we could read.";
  const parts: string[] = [];
  const verb = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (r.skipped.linkedPr) parts.push(verb(r.skipped.linkedPr, "already has an open PR", "already have an open PR"));
  if (r.skipped.assigned) parts.push(verb(r.skipped.assigned, "is assigned to someone", "are assigned to someone"));
  if (r.skipped.locked) parts.push(verb(r.skipped.locked, "is locked", "are locked"));
  if (r.skipped.noDescription) parts.push(verb(r.skipped.noDescription, "has no usable description", "have no usable description"));
  return `${r.checked} issue${r.checked === 1 ? "" : "s"} checked${parts.length ? ", " + parts.join(", ") : ""}.`;
}
