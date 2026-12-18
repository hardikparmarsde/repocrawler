import { Suspense } from "react";
import { auth } from "@/auth";
import { db } from "@/db";
import { savedIssues, userContributions } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { GitPullRequest } from "lucide-react";
import { SavedIssues } from "@/components/saved-issues";
import { SyncButton } from "@/components/sync-button";
import { TrackPrForm } from "@/components/track-pr-form";
import { loadUserGithubToken } from "@/lib/analysis/run";
import { fetchPrTurn } from "@/lib/contributions";

/** Asks GitHub whose move it is. Shows nothing when GitHub doesn't answer. */
async function TurnNote({ owner, repo, number, token }: { owner: string; repo: string; number: number; token?: string }) {
  const turn = await fetchPrTurn(owner, repo, number, token);
  if (!turn) return null;
  return (
    <div className={`text-xs mt-1 ${turn.who === "you" ? "text-amber-300" : "text-zinc-500"}`}>
      {turn.text} · since {new Date(turn.since).toLocaleDateString()}
    </div>
  );
}

export default async function ContributionsPage() {
  const session = await auth();
  const userId = session!.user!.id!;

  const [contribs, saved] = await Promise.all([
    db.select().from(userContributions).where(eq(userContributions.userId, userId)).orderBy(desc(userContributions.openedAt)),
    db.select().from(savedIssues).where(eq(savedIssues.userId, userId)).orderBy(desc(savedIssues.createdAt)),
  ]);

  const token = contribs.length > 0 || saved.length > 0 ? await loadUserGithubToken(userId) : undefined;
  const openCount = contribs.filter((c) => c.status === "open" || c.status === "draft").length;

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold">My Contributions</h1>
        {openCount > 0 && <SyncButton openCount={openCount} />}
      </div>
      <p className="text-sm text-zinc-500 mb-6">
        Issues you saved, and pull requests you&apos;ve opened.
      </p>

      <SavedIssues saved={saved} trackedPrs={contribs} token={token} />

      <TrackPrForm />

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
                  {(c.status === "open" || c.status === "draft") && (
                    <Suspense fallback={<div className="text-xs mt-1 text-zinc-600">Checking GitHub…</div>}>
                      <TurnNote owner={c.owner} repo={c.repo} number={c.prNumber} token={token} />
                    </Suspense>
                  )}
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
