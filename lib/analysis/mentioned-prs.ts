import type { IssueLite } from "@/lib/github";

const MAX_PER_ISSUE = 10;

/** Numbers of issues and PRs in the same repo that the issue's text mentions, as "#12" or as a link. */
export function mentionedNumbers(issue: Pick<IssueLite, "number" | "body">, nameWithOwner: string): number[] {
  const body = issue.body.replace(/<!--[\s\S]*?-->/g, "");
  const found = new Set<number>();
  // "other/repo#12" and "&#39;" are not mentions of this repo's #12 and #39.
  for (const m of body.matchAll(/(?<![\w/&.-])#(\d{1,9})\b/g)) found.add(Number(m[1]));
  for (const m of body.matchAll(/https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:pull|issues)\/(\d{1,9})\b/gi)) {
    if (m[1].toLowerCase() === nameWithOwner.toLowerCase()) found.add(Number(m[2]));
  }
  found.delete(issue.number);
  return [...found].slice(0, MAX_PER_ISSUE);
}

/**
 * The mentioned PRs that were merged after the issue was opened, which suggests the work is done.
 * One merged before that is more likely the cause of the issue ("broken since #12"), so it doesn't count.
 */
export function mergedSinceOpened(
  issue: Pick<IssueLite, "createdAt">,
  mentioned: number[],
  /** When each merged PR was merged; other numbers are missing. */
  mergedAt: ReadonlyMap<number, string>,
): number[] {
  return mentioned.filter((n) => Date.parse(mergedAt.get(n) ?? "") > Date.parse(issue.createdAt));
}
