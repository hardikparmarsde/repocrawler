import { githubClient } from "@/lib/github";

export interface PrStatus {
  number: number;
  title: string;
  state: "open" | "closed";
  merged: boolean;
  draft: boolean;
  mergedAt: string | null;
  closedAt: string | null;
  openedAt: string;
}

export function parsePrUrl(
  input: string,
): { owner: string; repo: string; number: number } | null {
  const m = input
    .trim()
    .match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/pull\/(\d+)(?:[/?#].*)?$/);
  if (!m) return null;
  return { owner: m[1], repo: m[2], number: parseInt(m[3], 10) };
}

export async function fetchPrStatus(
  owner: string,
  repo: string,
  prNumber: number,
  token?: string,
): Promise<PrStatus | null> {
  try {
    const gh = await githubClient(token);
    const { data } = await gh.rest.pulls.get({ owner, repo, pull_number: prNumber });
    return {
      number: data.number,
      title: data.title,
      state: data.state as "open" | "closed",
      merged: !!data.merged_at,
      draft: data.draft ?? false,
      mergedAt: data.merged_at ?? null,
      closedAt: data.closed_at ?? null,
      openedAt: data.created_at,
    };
  } catch {
    return null;
  }
}

export function prStatusToContributionStatus(
  pr: PrStatus,
): "open" | "merged" | "closed" | "draft" {
  if (pr.merged) return "merged";
  if (pr.draft) return "draft";
  if (pr.state === "closed") return "closed";
  return "open";
}
