import type { IssueLite } from "@/lib/github";

const DAY_MS = 24 * 60 * 60 * 1000;
export const STALE_AFTER_DAYS = 365;

/** Matches "stale", "stale?", "status: stale"; not "not stale", "no-stale" or "never-stale". */
export function isStaleLabel(name: string): boolean {
  return /\bstale\b/i.test(name.replace(/_/g, " ")) && !/\b(not?|non|never)[\s_-]*stale\b/i.test(name);
}

/** When a person last did something; falls back to GitHub's "updated" date, which bots also bump. */
export function lastActivityAt(issue: Pick<IssueLite, "updatedAt" | "lastHumanActivityAt">): string {
  return issue.lastHumanActivityAt ?? issue.updatedAt;
}

export function quietDays(issue: Pick<IssueLite, "updatedAt" | "lastHumanActivityAt">, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(lastActivityAt(issue))) / DAY_MS));
}

/** Stale: labelled so by the project, or no person has commented for about a year. */
export function isStale(issue: Pick<IssueLite, "labels" | "updatedAt" | "lastHumanActivityAt">, now: number): boolean {
  return issue.labels.some(isStaleLabel) || quietDays(issue, now) >= STALE_AFTER_DAYS;
}
