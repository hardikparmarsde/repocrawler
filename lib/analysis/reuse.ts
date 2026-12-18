import type { SelectedIssue } from "./select";
import { PROMPT_VERSION, type FinalAnalysis, type IssueScore, type MatchedIssue } from "./types";

/** The parts of an issue the score is based on. Comment counts are left out: they change often and say little. */
function scoredText(issue: MatchedIssue["issue"]): string {
  const packageName = "packageName" in issue ? issue.packageName : null;
  return JSON.stringify([issue.title, issue.body, [...issue.labels].sort(), packageName]);
}

/**
 * Scores from the last analysis for issues that haven't changed since. A re-run then only asks the
 * AI about new or edited issues, and a run that stopped halfway continues where it left off.
 */
export function reusableScores(previous: FinalAnalysis | null, issues: SelectedIssue[]): Map<number, IssueScore> {
  if (previous?.version !== PROMPT_VERSION) return new Map();
  const before = new Map(previous.matched.map((m) => [m.issue.number, m]));
  return new Map(
    issues.flatMap((issue): Array<[number, IssueScore]> => {
      const old = before.get(issue.number);
      const same = old?.score.status === "ok" && scoredText(old.issue) === scoredText(issue);
      return same ? [[issue.number, old.score]] : [];
    }),
  );
}
