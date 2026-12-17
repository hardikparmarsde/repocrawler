import { auth } from "@/auth";
import { db } from "@/db";
import { userContributions, accounts } from "@/db/schema";
import { and, eq, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { GitPullRequest, Plus } from "lucide-react";
import { parsePrUrl, fetchPrStatus, prStatusToContributionStatus } from "@/lib/contributions";
import { SyncButton } from "@/components/sync-button";

async function trackPr(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = session.user.id;

  const raw = String(formData.get("prUrl") ?? "").trim();
  const parsed = parsePrUrl(raw);
  if (!parsed) return;

  const [account] = await db
    .select({ accessToken: accounts.access_token })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "github")))
    .limit(1);

  const pr = await fetchPrStatus(
    parsed.owner,
    parsed.repo,
    parsed.number,
    account?.accessToken ?? undefined,
  );
  if (!pr) return;

  await db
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
    .onConflictDoNothing();

  revalidatePath("/contributions");
}

export default async function ContributionsPage() {
  const session = await auth();
  const userId = session!.user!.id!;

  const contribs = await db
    .select()
    .from(userContributions)
    .where(eq(userContributions.userId, userId))
    .orderBy(desc(userContributions.openedAt));

  const openCount = contribs.filter((c) => c.status === "open" || c.status === "draft").length;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold">My Contributions</h1>
        {openCount > 0 && <SyncButton openCount={openCount} />}
      </div>
      <p className="text-sm text-zinc-500 mb-6">
        Pull requests you&apos;ve opened on repos you analyzed.
      </p>

      {/* Track a PR */}
      <form
        action={trackPr}
        className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 mb-8 flex gap-2 items-end"
      >
        <div className="flex-1">
          <label className="text-xs font-medium text-zinc-400 mb-1 block">
            Track a PR
          </label>
          <input
            name="prUrl"
            type="url"
            placeholder="https://github.com/owner/repo/pull/123"
            required
            className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded text-sm font-medium shrink-0"
        >
          <Plus className="w-4 h-4" />
          Track
        </button>
      </form>

      {contribs.length === 0 ? (
        <div className="border border-dashed border-zinc-800 rounded-xl p-12 text-center">
          <GitPullRequest className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
          <h2 className="font-medium mb-2">No contributions tracked yet</h2>
          <p className="text-sm text-zinc-500 max-w-sm mx-auto">
            Paste a GitHub PR URL above to start tracking it.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-zinc-800 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
          {contribs.map((c) => (
            <a
              key={c.id}
              href={c.prUrl}
              target="_blank"
              rel="noreferrer"
              className="block p-4 hover:bg-zinc-800/30"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs px-2 py-0.5 rounded shrink-0 ${
                    c.status === "merged"
                      ? "bg-emerald-900/50 text-emerald-400"
                      : c.status === "closed"
                        ? "bg-red-900/50 text-red-400"
                        : c.status === "draft"
                          ? "bg-zinc-800 text-zinc-400"
                          : "bg-amber-900/50 text-amber-400"
                  }`}
                >
                  {c.status}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{c.title}</div>
                  <div className="text-xs text-zinc-500 font-mono mt-0.5">
                    {c.owner}/{c.repo} #{c.prNumber}
                  </div>
                </div>
                <div className="text-xs text-zinc-600 shrink-0">
                  {c.status === "merged" && c.mergedAt
                    ? `Merged ${new Date(c.mergedAt).toLocaleDateString()}`
                    : new Date(c.openedAt).toLocaleDateString()}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
