import type { IssueLite } from "@/lib/github";
import { isStale, lastActivityAt } from "./activity";
import { blockingLabel } from "./labels";
import { nonTaskKind, type NonTaskKind } from "./issue-kind";
import { detectPackage, packageFramework } from "./packages";

export const ISSUE_CAP = 15;

export type SelectionSource = "labelled" | "ai-estimated";

export interface SelectedIssue extends IssueLite {
  source: SelectionSource;
  thinDescription: boolean;
  /** Hardly any description: kept, but listed last. */
  needsDetail: boolean;
  /** A question or a list of other issues: kept, but listed last. */
  nonTask: NonTaskKind | null;
  /** Label saying the project isn't ready for a PR ("needs-design"): kept, but listed late. */
  blockedBy: string | null;
  /** Files the issue names that exist in the repo; missing when we couldn't check. */
  files?: string[];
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
    /** Only on older analyses, which dropped these issues instead of listing them last. */
    noDescription?: number;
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

/** "none": almost nothing to work from, list it last. "thin": usable title but little detail. */
export function descriptionQuality(issue: Pick<IssueLite, "title" | "body">): "ok" | "thin" | "none" {
  const { title, body } = usefulText(issue);
  if (title.length < 10 || title.length + body.length < 30) return "none";
  if (body.length < 80) return "thin";
  return "ok";
}

/**
 * Pick up to `cap` open issues worth suggesting. Only issues we know are taken are
 * skipped: locked, assigned, or linked to an open PR. When unsure, an issue stays but
 * goes last: active issues first, then stale ones, then ones with hardly any
 * description, then ones labelled as not ready for a PR, then ones that may be done already. Within each group, beginner-labelled issues come before unlabelled
 * ones, then the most recently active. The cap applies after filtering.
 */
export function selectIssues(
  candidates: IssueLite[],
  beginnerLabels: string[],
  packages: string[] = [],
  cap = ISSUE_CAP,
  now: number = Date.now(),
): { issues: SelectedIssue[]; report: SelectionReport } {
  const beginner = new Set(beginnerLabels.map((l) => l.toLowerCase()));
  const isLabelled = (i: IssueLite) => i.labels.some((l) => beginner.has(l.toLowerCase()));
  const group = (i: IssueLite) =>
    i.mergedPrs?.length ? 4 : blockingLabel(i) ? 3 : descriptionQuality(i) === "none" ? 2 : isStale(i, now) ? 1 : 0;
  const byPriority = (a: IssueLite, b: IssueLite) =>
    group(a) - group(b) ||
    Number(isLabelled(b)) - Number(isLabelled(a)) ||
    Date.parse(lastActivityAt(b)) - Date.parse(lastActivityAt(a));

  const unique = new Map<number, IssueLite>();
  for (const c of candidates) if (!unique.has(c.number)) unique.set(c.number, c);
  const ordered = [...unique.values()].sort(byPriority);

  const report: SelectionReport = {
    checked: ordered.length,
    kept: 0,
    labelledKept: 0,
    skipped: { locked: 0, assigned: 0, linkedPr: 0 },
  };
  const issues: SelectedIssue[] = [];

  for (const issue of ordered) {
    if (issue.locked) { report.skipped.locked++; continue; }
    if ((issue.assignees ?? []).length > 0) { report.skipped.assigned++; continue; }
    if ((issue.linkedOpenPrs ?? []).length > 0) { report.skipped.linkedPr++; continue; }
    if (issues.length >= cap) continue;

    const quality = descriptionQuality(issue);
    const labelled = isLabelled(issue);
    const packageName = detectPackage(issue, packages);
    issues.push({
      ...issue,
      source: labelled ? "labelled" : "ai-estimated",
      thinDescription: quality === "thin",
      needsDetail: quality === "none",
      nonTask: nonTaskKind(issue),
      blockedBy: blockingLabel(issue),
      packageName,
      packageFramework: packageName ? packageFramework(packageName) : null,
    });
    if (labelled) report.labelledKept++;
  }
  report.kept = issues.length;
  return { issues, report };
}

function skippedReasons(r: SelectionReport): string[] {
  const parts: string[] = [];
  const verb = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (r.skipped.linkedPr) parts.push(verb(r.skipped.linkedPr, "already has an open PR", "already have an open PR"));
  if (r.skipped.assigned) parts.push(verb(r.skipped.assigned, "is assigned to someone", "are assigned to someone"));
  if (r.skipped.locked) parts.push(verb(r.skipped.locked, "is locked", "are locked"));
  if (r.skipped.noDescription) parts.push(verb(r.skipped.noDescription, "has no usable description", "have no usable description"));
  return parts;
}

/** Plain-English reason when no issues survived selection, e.g. "22 issues checked, 19 already have an open PR". */
export function explainEmptySelection(r: SelectionReport, issuesEnabled = true): string {
  if (!issuesEnabled) return "This project doesn't use GitHub Issues. Check its guide for where work is tracked.";
  if (r.checked === 0) return "This repo has no open issues we could read.";
  return `${r.checked} issue${r.checked === 1 ? "" : "s"} checked${["", ...skippedReasons(r)].join(", ")}.`;
}

/** How many issues were hidden and why, or null when none were. */
export function describeHidden(r: SelectionReport): string | null {
  const reasons = skippedReasons(r);
  if (reasons.length === 0) return null;
  const { locked, assigned, linkedPr, noDescription = 0 } = r.skipped;
  return `${locked + assigned + linkedPr + noDescription} of ${r.checked} issues checked are hidden: ${reasons.join(", ")}.`;
}
