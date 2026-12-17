"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/db";
import { accounts, userContributions } from "@/db/schema";
import { fetchPrStatus, isPrAuthor, parsePrUrl, prStatusToContributionStatus } from "@/lib/contributions";

export type TrackPrState = { ok: boolean; message: string } | null;

export async function trackPr(_prev: TrackPrState, formData: FormData): Promise<TrackPrState> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, message: "Please sign in again." };
  const userId = session.user.id;

  const parsed = parsePrUrl(String(formData.get("prUrl") ?? ""));
  if (!parsed) {
    return { ok: false, message: "That isn't a GitHub pull request link. Use github.com/owner/repo/pull/123." };
  }

  const [account] = await db
    .select({ accessToken: accounts.access_token, githubId: accounts.providerAccountId })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "github")))
    .limit(1);

  const lookup = await fetchPrStatus(parsed.owner, parsed.repo, parsed.number, account?.accessToken ?? undefined);
  if (!lookup.ok) {
    return lookup.reason === "not_found"
      ? { ok: false, message: `No pull request #${parsed.number} found in ${parsed.owner}/${parsed.repo}. It may be private or the link may be wrong.` }
      : { ok: false, message: "GitHub didn't answer. Try again in a minute." };
  }
  const { pr } = lookup;

  if (!isPrAuthor(pr, account?.githubId)) {
    return {
      ok: false,
      message: `This PR was opened by ${pr.authorLogin ?? "another account"}. You can only track pull requests you opened.`,
    };
  }

  const inserted = await db
    .insert(userContributions)
    .values({
      userId,
      // Rebuilt from parsed parts so user input never becomes the link target.
      prUrl: `https://github.com/${parsed.owner}/${parsed.repo}/pull/${parsed.number}`,
      prNumber: pr.number,
      owner: parsed.owner,
      repo: parsed.repo,
      title: pr.title,
      status: prStatusToContributionStatus(pr),
      openedAt: new Date(pr.openedAt),
      mergedAt: pr.mergedAt ? new Date(pr.mergedAt) : null,
      closedAt: pr.closedAt ? new Date(pr.closedAt) : null,
    })
    .onConflictDoNothing()
    .returning({ id: userContributions.id });

  revalidatePath("/contributions");
  return inserted.length > 0
    ? { ok: true, message: `Now tracking #${pr.number}: ${pr.title}` }
    : { ok: true, message: "You're already tracking this PR." };
}
