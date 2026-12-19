import { median, MIN_PRS_FOR_MEDIAN } from "./merge-time";

const DAY_MS = 24 * 60 * 60 * 1000;
export const OUTSIDER_WINDOW_DAYS = 90;

/** A finished (merged or closed) PR by someone outside the project. */
export interface OutsiderPr {
  createdAt: string;
  closedAt: string;
  mergedAt: string | null;
  /** First comment or review by a person other than the author. */
  firstReplyAt: string | null;
}

export interface OutsiderStats {
  total: number;
  merged: number;
  /** Null when there are too few PRs to say. */
  medianMergeHours: number | null;
  medianReplyHours: number | null;
  /** PRs that got a reply or a merge from a person. */
  answered: number;
  /** Closing dates of the oldest and newest PR counted. */
  from: string | null;
  to: string | null;
}

/** What happened to outsiders' PRs that were merged or closed in the window before `now`. */
export function outsiderStats(prs: OutsiderPr[], now: number): OutsiderStats {
  const recent = prs
    .filter((p) => now - Date.parse(p.closedAt) <= OUTSIDER_WINDOW_DAYS * DAY_MS)
    .sort((a, b) => Date.parse(a.closedAt) - Date.parse(b.closedAt));
  const hoursSinceOpened = (p: OutsiderPr, end: string) => Math.max(0, (Date.parse(end) - Date.parse(p.createdAt)) / 3_600_000);
  const merges = recent.flatMap((p) => (p.mergedAt ? [hoursSinceOpened(p, p.mergedAt)] : []));
  const replies = recent.flatMap((p) => {
    const answer = p.firstReplyAt ?? p.mergedAt;
    return answer ? [hoursSinceOpened(p, answer)] : [];
  });
  const typical = (hours: number[]) => (hours.length >= MIN_PRS_FOR_MEDIAN ? median(hours) : null);
  return {
    total: recent.length,
    merged: merges.length,
    medianMergeHours: typical(merges),
    medianReplyHours: typical(replies),
    answered: replies.length,
    from: recent[0]?.closedAt ?? null,
    to: recent.at(-1)?.closedAt ?? null,
  };
}

/** Below this share of merged PRs, the summary warns that getting merged is hard. */
const LOW_MERGE_SHARE = 0.2;

/** "3 of 40 pull requests…", or null when there are too few to say. */
export function outsiderFact(stats: OutsiderStats | null | undefined): string | null {
  if (!stats || stats.total < MIN_PRS_FOR_MEDIAN) return null;
  return `${stats.merged} of ${stats.total} recently finished pull requests from outside contributors were merged on GitHub`;
}

/** A sentence for the summary when few outsiders' PRs get merged, else null. Not left to the AI, which may skip it. */
export function lowMergeWarning(stats: OutsiderStats | null | undefined): string | null {
  const fact = outsiderFact(stats);
  if (!fact || !stats || stats.merged / stats.total >= LOW_MERGE_SHARE) return null;
  return `Getting a pull request merged here may be hard: only ${fact}. Some projects merge by hand, which GitHub shows as closed, so ask in the issue before you start.`;
}
