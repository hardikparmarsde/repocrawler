import { auth } from "@/auth";
import { db } from "@/db";
import { repoAnalyses } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import Link from "next/link";
import { Search, Clock, AlertTriangle } from "lucide-react";
import { parseRepoUrl } from "@/lib/github";
import { runAnalysis } from "@/lib/analysis/run";
import { getUserRateLimitStatus, formatResetTime } from "@/lib/rate-limit";

async function startAnalysis(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const parsed = parseRepoUrl(String(formData.get("repoUrl") ?? ""));
  if (!parsed) {
    redirect(`/analyze?error=invalid_url`);
  }

  const status = await getUserRateLimitStatus(session.user.id);
  if (status.isLimited) {
    redirect(`/analyze?error=rate_limit`);
  }

  const [row] = await db
    .insert(repoAnalyses)
    .values({
      userId: session.user.id,
      owner: parsed.owner,
      repo: parsed.repo,
      status: "pending",
    })
    .onConflictDoUpdate({
      target: [repoAnalyses.userId, repoAnalyses.owner, repoAnalyses.repo],
      set: { status: "pending", errorMessage: null },
    })
    .returning({ id: repoAnalyses.id });

  // Fire-and-forget: analysis runs AFTER the redirect response is streamed.
  // Note: on serverless, enforces the function's execution-timeout cap.
  // For heavy repos, migrate to BullMQ in Phase 5.
  after(async () => {
    try {
      await runAnalysis(row.id);
    } catch (err) {
      console.error("Analysis failed", row.id, err);
    }
  });

  redirect(`/analyze/${parsed.owner}/${parsed.repo}`);
}

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  const userId = session!.user!.id!;
  const { error } = await searchParams;

  const [recent, limitStatus] = await Promise.all([
    db
      .select()
      .from(repoAnalyses)
      .where(eq(repoAnalyses.userId, userId))
      .orderBy(desc(repoAnalyses.createdAt))
      .limit(10),
    getUserRateLimitStatus(userId),
  ]);

  const resetIn = formatResetTime(limitStatus.resetsAt);

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="text-center mb-10 pt-8">
        <h1 className="text-3xl font-bold mb-3">Analyze a repository</h1>
        <p className="text-zinc-400">
          Paste any public GitHub repo URL. Get a contributor onboarding path in under a minute.
        </p>
      </div>

      {/* Error banner */}
      {error === "rate_limit" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-amber-400" />
          <div>
            <div className="font-semibold text-amber-200">Daily limit reached</div>
            <div className="mt-1 text-amber-200/80">
              You&rsquo;ve used all {limitStatus.limit} analyses in the last 24 hours.
              {resetIn && ` Resets in ${resetIn}.`}
            </div>
          </div>
        </div>
      )}
      {error === "invalid_url" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-800/60 bg-red-950/30 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-400" />
          <div className="text-red-200/90">
            That doesn&rsquo;t look like a GitHub repo URL. Try something like{" "}
            <code className="rounded bg-red-900/40 px-1 py-0.5 text-xs">github.com/vercel/next.js</code>.
          </div>
        </div>
      )}

      <form action={startAnalysis} className="mb-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2 flex items-center gap-2">
          <Search className="w-5 h-5 text-zinc-500 ml-3" />
          <input
            name="repoUrl"
            type="text"
            placeholder="github.com/vercel/next.js"
            required
            disabled={limitStatus.isLimited}
            className="flex-1 bg-transparent outline-none text-sm py-2.5 disabled:text-zinc-600 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={limitStatus.isLimited}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors"
          >
            Analyze →
          </button>
        </div>
        <p className="text-xs text-zinc-600 mt-3 text-center">
          Try: <code className="mono text-zinc-500">facebook/react</code> ·{" "}
          <code className="mono text-zinc-500">microsoft/vscode</code> ·{" "}
          <code className="mono text-zinc-500">supabase/supabase</code>
        </p>
      </form>

      {limitStatus.limit !== null ? (
        <div className="mb-10 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <span>
            {limitStatus.used} of {limitStatus.limit} analyses used in the last 24h
          </span>
          {resetIn && limitStatus.used > 0 && (
            <>
              <span className="text-zinc-700">·</span>
              <span>resets in {resetIn}</span>
            </>
          )}
        </div>
      ) : (
        <div className="mb-10" />
      )}

      <section>
        <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4" />
          Recent analyses
        </h2>
        {recent.length === 0 ? (
          <div className="border border-dashed border-zinc-800 rounded-lg p-8 text-center text-sm text-zinc-500">
            Your analysis history will show up here.
          </div>
        ) : (
          <div className="space-y-2">
            {recent.map((a) => (
              <Link
                key={a.id}
                href={`/analyze/${a.owner}/${a.repo}`}
                className="block bg-zinc-900 border border-zinc-800 rounded-lg p-4 hover:border-zinc-700"
              >
                <div className="flex items-center justify-between">
                  <div className="font-mono text-sm">
                    {a.owner}/{a.repo}
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      a.status === "complete"
                        ? "bg-emerald-900/50 text-emerald-400"
                        : a.status === "analyzing"
                          ? "bg-amber-900/50 text-amber-400"
                          : a.status === "failed"
                            ? "bg-red-900/50 text-red-400"
                            : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
                <div className="text-xs text-zinc-500 mt-1">
                  {new Date(a.createdAt).toLocaleString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
