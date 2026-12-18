import { githubClient, isBotLogin } from "@/lib/github";
import { prTurn, type PrTurn } from "@/lib/pr-turn";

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

type Person = { login: string; __typename: string } | null;

interface GqlPr {
  state: "OPEN" | "CLOSED" | "MERGED";
  createdAt: string;
  reviewDecision: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  author: Person;
  commits: { nodes: Array<{ commit: { committedDate: string } }> };
  comments: { nodes: Array<{ createdAt: string; author: Person }> };
  reviews: { nodes: Array<{ submittedAt: string | null; author: Person }> };
}

/** Whose move it is on one PR right now, or null when it is finished or GitHub can't say. */
export async function fetchPrTurn(owner: string, repo: string, number: number, token?: string): Promise<PrTurn | null> {
  try {
    const gh = await githubClient(token);
    const { repository } = await gh.graphql<{ repository: { pullRequest: GqlPr } }>(
      `
query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      state createdAt reviewDecision
      author { login __typename }
      commits(last: 1) { nodes { commit { committedDate } } }
      comments(last: 20) { nodes { createdAt author { login __typename } } }
      reviews(last: 20) { nodes { submittedAt author { login __typename } } }
    }
  }
}`,
      { owner, name: repo, number, request: { signal: AbortSignal.timeout(8_000) } },
    );
    const pr = repository.pullRequest;
    if (pr.state !== "OPEN" || !pr.author) return null;
    const byPeople = (at: string | null, author: Person) =>
      at && author && author.__typename !== "Bot" && !isBotLogin(author.login) ? [{ login: author.login, at }] : [];
    return prTurn({
      authorLogin: pr.author.login,
      openedAt: pr.createdAt,
      lastCommitAt: pr.commits.nodes[0]?.commit.committedDate ?? null,
      changesRequested: pr.reviewDecision === "CHANGES_REQUESTED",
      approved: pr.reviewDecision === "APPROVED",
      replies: [
        ...pr.comments.nodes.flatMap((c) => byPeople(c.createdAt, c.author)),
        ...pr.reviews.nodes.flatMap((r) => byPeople(r.submittedAt, r.author)),
      ],
    });
  } catch (e) {
    console.log(`[contributions] ${owner}/${repo}#${number}: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    return null;
  }
}
