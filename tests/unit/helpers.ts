import type { IssueLite } from "../../lib/github";
import type { SelectedIssue } from "../../lib/analysis/select";

export function issue(n: number, over: Partial<IssueLite> = {}): IssueLite {
  return {
    number: n,
    title: `Fix the widget rendering bug number ${n}`,
    body: "Steps to reproduce: open the page, click the widget, see the error in the console. Expected it to render.",
    labels: [],
    commentsCount: 0,
    authorLogin: "someone",
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    url: `https://github.com/o/r/issues/${n}`,
    assignees: [],
    locked: false,
    linkedOpenPrs: [],
    ...over,
  };
}

export function selected(n: number, over: Partial<SelectedIssue> = {}): SelectedIssue {
  return {
    ...issue(n),
    source: "labelled",
    thinDescription: false,
    needsDetail: false,
    nonTask: null,
    blockedBy: null,
    packageName: null,
    packageFramework: null,
    ...over,
  };
}
