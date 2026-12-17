import { auth } from "@/auth";
import { db } from "@/db";
import { userContributions, accounts } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { fetchPrStatus, prStatusToContributionStatus } from "@/lib/contributions";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  // Get the user's GitHub token for authenticated API calls.
  const [account] = await db
    .select({ accessToken: accounts.access_token })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "github")))
    .limit(1);
  const token = account?.accessToken ?? undefined;

  // Only sync PRs that are still open or draft (closed/merged are final).
  const open = await db
    .select()
    .from(userContributions)
    .where(
      and(
        eq(userContributions.userId, userId),
        inArray(userContributions.status, ["open", "draft"]),
      ),
    );

  let synced = 0;
  for (const contrib of open) {
    const lookup = await fetchPrStatus(contrib.owner, contrib.repo, contrib.prNumber, token ?? undefined);
    if (!lookup.ok) continue;
    const { pr } = lookup;

    const newStatus = prStatusToContributionStatus(pr);
    if (newStatus === contrib.status) continue;

    await db
      .update(userContributions)
      .set({
        status: newStatus,
        mergedAt: pr.mergedAt ? new Date(pr.mergedAt) : null,
        closedAt: pr.closedAt ? new Date(pr.closedAt) : null,
        title: pr.title,
      })
      .where(eq(userContributions.id, contrib.id));
    synced++;
  }

  return NextResponse.json({ synced, total: open.length });
}
