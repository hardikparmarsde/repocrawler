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
  /** GitHub's numeric user id of the PR author, as a string; null for deleted accounts. */
  authorId: string | null;
  authorLogin: string | null;
}

export type PrLookup =
  | { ok: true; pr: PrStatus }
  | { ok: false; reason: "not_found" | "error"; message?: string };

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
): Promise<PrLookup> {
  try {
    const gh = await githubClient(token);
    const { data } = await gh.rest.pulls.get({ owner, repo, pull_number: prNumber });
    return {
      ok: true,
      pr: {
        number: data.number,
        title: data.title,
        state: data.state as "open" | "closed",
        merged: !!data.merged_at,
        draft: data.draft ?? false,
        mergedAt: data.merged_at ?? null,
        closedAt: data.closed_at ?? null,
        openedAt: data.created_at,
        authorId: data.user ? String(data.user.id) : null,
        authorLogin: data.user?.login ?? null,
      },
    };
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 404) return { ok: false, reason: "not_found" };
    return { ok: false, reason: "error", message: e instanceof Error ? e.message.slice(0, 200) : undefined };
  }
}

/** True when the signed-in user's GitHub account opened the PR. */
export function isPrAuthor(pr: Pick<PrStatus, "authorId">, githubAccountId: string | null | undefined): boolean {
  return !!pr.authorId && !!githubAccountId && pr.authorId === githubAccountId;
}

/** Merged and closed are final, so they win over draft: a closed draft is "closed". */
export function prStatusToContributionStatus(
  pr: Pick<PrStatus, "merged" | "draft" | "state">,
): "open" | "merged" | "closed" | "draft" {
  if (pr.merged) return "merged";
  if (pr.state === "closed") return "closed";
  if (pr.draft) return "draft";
  return "open";
}
