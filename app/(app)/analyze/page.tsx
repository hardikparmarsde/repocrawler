import { auth } from "@/auth";
import { db } from "@/db";
import { repoAnalyses } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Clock, AlertTriangle } from "lucide-react";
import { AnalyzeForm, type AnalyzeFormState } from "@/components/analyze-form";
import { CANCELLED_MESSAGE } from "@/lib/analysis/failure";
import { parseRepoUrl } from "@/lib/github";
import { failStuckAnalyses } from "@/lib/analysis/run";
import { requestAnalysis } from "@/lib/analysis/request";
import { getUserRateLimitStatus, formatResetTime } from "@/lib/rate-limit";

// The background analysis started by the server action below runs within this limit.
export const maxDuration = 300;

async function startAnalysis(_prev: AnalyzeFormState, formData: FormData): Promise<AnalyzeFormState> {
  "use server";
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const parsed = parseRepoUrl(String(formData.get("repoUrl") ?? ""));
  if (!parsed) return { error: "Enter a GitHub repository, like vercel/next.js or https://github.com/vercel/next.js" };

  const result = await requestAnalysis(session.user.id, parsed);
  if (!result.ok) {
    if (result.error === "github") return { error: result.message };
    if (result.error === "not_found") {
      return { error: `We couldn’t find ${parsed.owner}/${parsed.repo}. Check the spelling. RepoCrawler can only read public repositories.` };
    }
    if (result.error === "rate_limit") redirect("/analyze?error=rate_limit");
  }
  const target = result.ok ? result : parsed;
  redirect(`/analyze/${target.owner}/${target.repo}`);
}

export default async function AnalyzePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  const userId = session!.user!.id!;
  const { error } = await searchParams;

  await failStuckAnalyses(userId);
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
    <div className="max-w-3xl mx-auto p-4 md:p-8">
      <div className="text-center mb-10 pt-8">
        <h1 className="text-3xl font-bold mb-3">Analyze a repository</h1>
        <p className="text-zinc-400">
          Paste any public GitHub repo URL. Get a contributor onboarding path in a few minutes.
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
      {error === "not_found" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-800/60 bg-red-950/30 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-400" />
          <div className="text-red-200/90">
            We couldn&rsquo;t find that repository on GitHub, or it isn&rsquo;t public.
          </div>
        </div>
      )}
      {error === "github" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-800/60 bg-red-950/30 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-400" />
          <div className="text-red-200/90">
            GitHub didn&rsquo;t answer, so the analysis didn&rsquo;t start. Try again in a few minutes.
          </div>
        </div>
      )}

      <AnalyzeForm action={startAnalysis} disabled={limitStatus.isLimited} />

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
                    {a.errorMessage === CANCELLED_MESSAGE ? "cancelled" : a.status}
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
