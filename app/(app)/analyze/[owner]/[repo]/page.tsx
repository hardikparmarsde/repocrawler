import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { savedIssues } from "@/db/schema";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Star, GitFork, Users, RotateCw } from "lucide-react";
import { LiveRun } from "@/components/live-run";
import { SubmitButton } from "@/components/submit-button";
import { SaveIssueButton } from "@/components/save-issue-button";
import { groqRpm, groqTpm } from "@/lib/groq";
import { geminiRpm, llmProvider } from "@/lib/llm";
import { CANCELLED_MESSAGE } from "@/lib/analysis/failure";
import { formatStepTime } from "@/lib/analysis/progress";
import { cancelRun, latestRun, loadEvents, usualMinutes } from "@/lib/analysis/runs";
import { failStuckAnalyses, loadUserGithubToken } from "@/lib/analysis/run";
import { splitByAvailability, takenReason, TAKEN_TEXT, type IssueNow } from "@/lib/analysis/still-free";
import { findAnalysis, requestAnalysis } from "@/lib/analysis/request";
import { describeHidden, explainEmptySelection, type SelectedIssue } from "@/lib/analysis/select";
import { isReadyToStart } from "@/lib/analysis/match";
import type { QuotedRule, RepoRules } from "@/lib/analysis/rules";
import { contributionVerdict, recentMerges, type Verdict } from "@/lib/analysis/verdict";
import { blobUrl, fetchIssuesNow, githubClient, MERGED_PR_LIMIT, type LanguageStat, type RepoMeta, type RepoRawData } from "@/lib/github";
import { OUTSIDER_WINDOW_DAYS, type OutsiderStats } from "@/lib/analysis/outsiders";
import { formatDuration, MIN_PRS_FOR_MEDIAN, type MergeTimes } from "@/lib/analysis/merge-time";
import type { Checkpoint, FinalAnalysis, MatchedIssue, SynthesisResult } from "@/lib/analysis/types";

export const dynamic = "force-dynamic";
// The retry action starts a background analysis that runs within this limit.
export const maxDuration = 300;

async function retryAnalysis(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const owner = String(formData.get("owner") ?? "");
  const repo = String(formData.get("repo") ?? "");
  const result = await requestAnalysis(session.user.id, { owner, repo }, { resume: formData.get("resume") === "1" });
  if (!result.ok && result.error !== "in_progress") redirect(`/analyze?error=${result.error}`);
  redirect(`/analyze/${owner}/${repo}`);
}

async function cancelAnalysis(formData: FormData) {
  "use server";
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  await cancelRun(session.user.id, String(formData.get("runId") ?? ""));
  refresh();
}

/** From how long recent analyses took, or from the AI provider's limits when there are too few. */
async function usually(): Promise<string> {
  const measured = await usualMinutes();
  if (measured) return `usually ${measured.min}–${measured.max} min`;
  if (llmProvider("scorer") === "groq") return groqRpm() > 0 || groqTpm() > 0 ? "usually 3–5 min" : "usually 1–2 min";
  const rpm = llmProvider("scorer") === "gemini" ? geminiRpm() : 0;
  if (rpm <= 0) return "usually 1–2 min";
  const minutes = Math.ceil(17 / rpm); // up to 15 issues + rules + summary
  return `usually ${minutes}–${minutes + 1} min`;
}

async function currentTime(): Promise<number> {
  return Date.now();
}

export default async function AnalysisPage({ params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  const session = await auth();
  const userId = session!.user!.id!;

  await failStuckAnalyses(userId);
  const analysis = await findAnalysis(userId, owner, repo);
  if (!analysis) notFound();
  if (analysis.owner !== owner || analysis.repo !== repo) redirect(`/analyze/${analysis.owner}/${analysis.repo}`);

  const saved = await db
    .select({ number: savedIssues.issueNumber })
    .from(savedIssues)
    .where(and(eq(savedIssues.userId, userId), eq(savedIssues.owner, owner), eq(savedIssues.repo, repo)));
  const saving: Saving = { owner, repo, saved: new Set(saved.map((s) => s.number)) };

  const inProgress = analysis.status === "pending" || analysis.status === "analyzing";
  const run = analysis.status === "complete" ? null : await latestRun(analysis.id);
  const cancelled = analysis.errorMessage === CANCELLED_MESSAGE;
  const report = analysis.rawResult as FinalAnalysis | null;
  const tookMs = analysis.analyzedAt && analysis.startedAt ? analysis.analyzedAt.getTime() - analysis.startedAt.getTime() : 0;

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8">
      <Link href="/analyze" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back to analyze
      </Link>

      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold mono break-words">
            {analysis.owner}/{analysis.repo}
          </h1>
          <a
            href={`https://github.com/${analysis.owner}/${analysis.repo}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-emerald-400 hover:underline inline-flex items-center gap-1"
          >
            View on GitHub <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <div className="flex items-center gap-2">
          {analysis.status === "complete" && (
            <>
              {tookMs > 0 && <span className="hidden sm:inline text-xs text-zinc-500">Finished in {formatStepTime(tookMs)}</span>}
              <RetryButton owner={analysis.owner} repo={analysis.repo} label="Re-run" />
              <span className="text-xs px-3 py-1 rounded bg-emerald-900/50 text-emerald-400">complete</span>
            </>
          )}
          {analysis.status === "failed" && (
            <span className={`text-xs px-3 py-1 rounded ${cancelled ? "bg-zinc-800 text-zinc-400" : "bg-red-900/50 text-red-400"}`}>
              {cancelled ? "cancelled" : "failed"}
            </span>
          )}
        </div>
      </div>

      {analysis.status === "failed" && (
        <div
          className={`border rounded-xl p-6 mb-6 flex flex-wrap items-start justify-between gap-4 ${
            cancelled ? "border-zinc-800 bg-zinc-900" : "border-red-900/50 bg-red-950/20"
          }`}
        >
          <div className="min-w-0">
            <div className={`text-sm font-medium mb-1 ${cancelled ? "text-zinc-200" : "text-red-400"}`}>
              {cancelled ? "Analysis cancelled" : "Analysis failed"}
            </div>
            <p className="text-sm text-zinc-400">{analysis.errorMessage ?? "Unknown error."}</p>
          </div>
          <div className="flex gap-2">
            {run?.checkpoint.repo && <RetryButton owner={analysis.owner} repo={analysis.repo} label="Retry from this step" primary resume />}
            <RetryButton owner={analysis.owner} repo={analysis.repo} label="Start over" primary={!run?.checkpoint.repo} />
          </div>
        </div>
      )}

      {run && (
        <div className="space-y-6">
          <LiveRun
            key={run.id}
            runId={run.id}
            name={`${analysis.owner}/${analysis.repo}`}
            live={inProgress}
            startedAt={run.createdAt.getTime()}
            serverNow={await currentTime()}
            initialEvents={await loadEvents(run.id)}
            usually={await usually()}
            cancel={cancelAnalysis}
            snapshot={
              run.checkpoint.overview && (
                <div id="section-details" className="scroll-mt-4">
                  <RepoFacts {...run.checkpoint.overview} raw={run.checkpoint.repo?.raw} />
                </div>
              )
            }
          />
          <PartialReport checkpoint={run.checkpoint} live={inProgress} saving={saving} />
        </div>
      )}

      {report && analysis.status !== "complete" && (
        <details className="mt-8 border border-zinc-800 rounded-xl">
          <summary className="p-5 text-sm text-zinc-300 hover:text-white">
            Show your previous report{analysis.analyzedAt ? ` from ${analysis.analyzedAt.toISOString().slice(0, 10)}` : ""}
          </summary>
          <div className="p-5 pt-0">
            <AnalysisDashboard result={report} issuesNow={checkIssuesNow(userId, report)} saving={saving} />
          </div>
        </details>
      )}

      {report && analysis.status === "complete" && (
        <AnalysisDashboard result={report} issuesNow={checkIssuesNow(userId, report)} saving={saving} />
      )}
    </div>
  );
}

/** The sections of a run that are ready, while the rest is still being worked on. */
function PartialReport({ checkpoint, live, saving }: { checkpoint: Partial<Checkpoint>; live: boolean; saving: Saving }) {
  const { repo, rules: rulesResult, matched } = checkpoint;
  if (!repo) return null;
  const { raw, selection } = repo;
  const rules = rulesResult?.rules;
  return (
    <div className="space-y-6">
      {matched ? (
        <section id="section-score" className="scroll-mt-4 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
          <h2 className="font-semibold px-5 py-3 border-b border-zinc-800">🎯 Matched Issues</h2>
          <IssueList matched={matched} empty={explainEmptySelection(selection, raw.meta.issuesEnabled)} saving={saving} />
        </section>
      ) : (
        raw.issues.length > 0 && <WhileYouWait raw={raw} live={live} />
      )}
      {rules && (
        <div id="section-rules" className="scroll-mt-4 space-y-6">
          <PolicyBanner rules={rules} verdict={contributionVerdict(raw.meta, rules)} forkOf={raw.meta.forkOf} />
          <Checklist rules={rules} />
        </div>
      )}
      <div id="section-repo" className="scroll-mt-4 space-y-6">
        <SetupSteps raw={raw} />
        <PrBots raw={raw} />
        {raw.outsiders !== undefined && <OutsiderScorecard stats={raw.outsiders} />}
      </div>
    </div>
  );
}

function WhileYouWait({ raw, live }: { raw: RepoRawData; live: boolean }) {
  const docs = [raw.docs?.readme, raw.docs?.contributing].filter((d) => d != null);
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <h2 className="font-semibold mb-1">{live ? "While you wait" : "Issues picked, not ranked yet"}</h2>
      <p className="text-xs text-zinc-500 mb-3">These issues were free when we read them. They aren&rsquo;t ranked for your skills yet.</p>
      <ul className="space-y-1.5 text-sm">
        {raw.issues.map((i) => (
          <li key={i.number} className="truncate">
            <a href={i.url} target="_blank" rel="noreferrer" className="text-zinc-300 hover:text-white hover:underline">
              <span className="mono text-xs text-zinc-500">#{i.number}</span> {i.title}
            </a>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-sm">
        {docs.map((d) => (
          <a key={d.path} href={d.url ?? blobUrl(raw.meta, d.path)} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
            Read {d.path} ↗
          </a>
        ))}
        <Link href="/analyze" className="text-emerald-400 hover:underline">
          Analyze another repo
        </Link>
      </div>
    </section>
  );
}

/** Asks GitHub again whether the matched issues are free. Null when it fails: the page must still load. */
async function checkIssuesNow(userId: string, { raw, matched }: FinalAnalysis): Promise<ReadonlyMap<number, IssueNow> | null> {
  try {
    const gh = await githubClient(await loadUserGithubToken(userId));
    return await fetchIssuesNow(gh, raw.meta.owner, raw.meta.repo, matched.map((m) => m.issue.number), 8_000);
  } catch (e) {
    console.log(`[analysis page] ${raw.meta.owner}/${raw.meta.repo}: issue check failed: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    return null;
  }
}

interface RetryButtonProps {
  owner: string;
  repo: string;
  label: string;
  primary?: boolean;
  /** Keep the steps the last run finished. */
  resume?: boolean;
}

function RetryButton({ owner, repo, label, primary, resume }: RetryButtonProps) {
  return (
    <form action={retryAnalysis}>
      <input type="hidden" name="owner" value={owner} />
      <input type="hidden" name="repo" value={repo} />
      {resume && <input type="hidden" name="resume" value="1" />}
      <SubmitButton
        pendingLabel="Starting…"
        icon={<RotateCw aria-hidden className="w-3 h-3" />}
        className={`text-xs px-3 py-1.5 rounded-md font-medium ${
          primary ? "bg-emerald-600 hover:bg-emerald-500 text-white" : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
        }`}
      >
        {label}
      </SubmitButton>
    </form>
  );
}

function formatAge(days: number | undefined): string | null {
  if (days === undefined) return null;
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

function costLabel(s: SynthesisResult): string {
  if (s.freeTier) return "cost: free tier";
  if (s.costTracked === false || (s.provider === "gemini" && s.costTracked === undefined)) {
    return "cost: not tracked (set GEMINI_INPUT_USD_PER_MTOK and GEMINI_OUTPUT_USD_PER_MTOK)";
  }
  if (s.provider === undefined) return `cost: $${(s.totalCostCents / 100).toFixed(4)} (older analysis, may be overstated)`;
  return `cost: $${(s.totalCostCents / 100).toFixed(4)}`;
}

function PolicyBanner({ rules, verdict, forkOf }: { rules: RepoRules; verdict: Verdict; forkOf?: string | null }) {
  const tone =
    !verdict.canOpenPr
      ? "border-red-900/60 bg-red-950/30"
      : verdict.status === "open"
        ? "border-emerald-900/50 bg-emerald-950/20"
        : "border-amber-900/50 bg-amber-950/20";
  return (
    <section className={`border rounded-xl p-5 ${tone}`}>
      <div className="text-xs font-medium text-zinc-400 mb-1">CONTRIBUTION POLICY</div>
      <h2 className="font-semibold">{verdict.label}</h2>
      {verdict.detail && <p className="mt-2 text-sm text-zinc-300">{verdict.detail}</p>}
      {forkOf && (
        <p className="mt-2 text-sm text-zinc-300">
          This is a fork of{" "}
          <a href={`https://github.com/${forkOf}`} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
            {forkOf}
          </a>
          . Contributions usually belong in the original repo.
        </p>
      )}
      {verdict.basis === "github" && rules.policyEvidence && (
        <p className="mt-2 text-xs text-zinc-500">The written guide also says:</p>
      )}
      {rules.policyEvidence && (
        <blockquote className="mt-2 border-l-2 border-zinc-600 pl-3 text-sm text-zinc-300 italic">
          &ldquo;{rules.policyEvidence.quote}&rdquo;{" "}
          <a href={rules.policyEvidence.source.url} target="_blank" rel="noreferrer" className="not-italic text-xs text-emerald-400 hover:underline">
            {rules.policyEvidence.source.path} ↗
          </a>
        </blockquote>
      )}
      {rules.externalGuideUrl && (
        <p className="mt-2 text-sm text-zinc-300">
          Rules are on another site:{" "}
          <a href={rules.externalGuideUrl} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline break-all">
            {rules.externalGuideUrl}
          </a>
          . We didn&rsquo;t read that page, so check it before opening a PR.
        </p>
      )}
      {rules.status === "no_sources" && (
        <p className="mt-2 text-sm text-zinc-400">
          No contributing guide, PR template or AI policy was found in the repo or its owner&rsquo;s shared files. Ask in an issue before starting work.
        </p>
      )}
      {rules.status === "failed" && (
        <p className="mt-2 text-sm text-zinc-400">We couldn&rsquo;t read the contributing guide this time. Check it yourself:</p>
      )}
      {rules.sources.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span>Read from:</span>
          {rules.sources.map((s) => (
            <a key={s.path} href={s.url} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white hover:underline">
              {s.path}
              {s.truncated ? " (only the first 50,000 characters)" : ""}
              {s.inheritedFrom ? " (shared by all of this owner’s repos)" : ""}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

function RepoHealth({ raw }: { raw: RepoRawData }) {
  // Older analyses didn't store these dates.
  if (!raw.fetchedAt) return null;
  const now = Date.parse(raw.fetchedAt);
  const ago = (iso: string) => formatAge(Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000)));
  const merges = recentMerges(raw.prs, now, MERGED_PR_LIMIT);
  const { pushedAt, latestRelease } = raw.meta;
  const quiet = merges.count === 0;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 mt-3">
      {pushedAt && <span>Last push: {ago(pushedAt)}</span>}
      <span>
        Latest release:{" "}
        {latestRelease
          ? `${latestRelease.name}${latestRelease.publishedAt ? `, ${ago(latestRelease.publishedAt)}` : ""}`
          : "none on GitHub"}
      </span>
      <span className={quiet ? "text-amber-300" : undefined}>
        {quiet
          ? "No PRs by people merged in the last 30 days"
          : `${merges.count}${merges.capped ? "+" : ""} PR${merges.count === 1 ? "" : "s"} by people merged in the last 30 days`}
      </span>
      {raw.meta.license !== undefined && (
        <span className={raw.meta.license ? undefined : "text-amber-300"}>Licence: {raw.meta.license ?? "none found"}</span>
      )}
      <span>as of {raw.fetchedAt.slice(0, 10)}</span>
    </div>
  );
}

function Checklist({ rules }: { rules: RepoRules }) {
  if (rules.checklist.length === 0) return null;
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <h2 className="font-semibold mb-1">✅ Before you open a PR</h2>
      <p className="text-xs text-zinc-500 mb-3">Each item links to the repo text it comes from.</p>
      <ul className="space-y-2 text-sm">
        {rules.checklist.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-zinc-600">☐</span>
            <div>
              <div className="text-zinc-200">{c.item}</div>
              <div className="text-xs text-zinc-500">
                {c.quote && <span className="italic">&ldquo;{c.quote}&rdquo; </span>}
                <a href={c.source.url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
                  {c.source.path} ↗
                </a>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PrBots({ raw }: { raw: RepoRawData }) {
  if (raw.prBots === undefined || raw.prBots?.length === 0) return null;
  return (
    <section className="bg-zinc-900 border border-amber-900/50 rounded-xl p-5">
      <h2 className="font-semibold mb-1">🤖 Bots that may close your PR</h2>
      {raw.prBots === null ? (
        <p className="text-xs text-zinc-500">We couldn&rsquo;t read this repo&rsquo;s workflows this time.</p>
      ) : (
        <>
          <p className="text-xs text-zinc-500 mb-3">
            Found in the repo&rsquo;s workflow files, in their own words. Open the file to see the exact rule.
          </p>
          <ul className="space-y-2 text-sm">
            {raw.prBots.map((b, i) => (
              <li key={i}>
                <div className="text-zinc-200">{b.detail ?? b.title}</div>
                <a
                  href={blobUrl(raw.meta, `.github/workflows/${encodeURIComponent(b.file)}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-emerald-400 hover:underline"
                >
                  {b.file} ↗
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function OutsiderScorecard({ stats }: { stats: OutsiderStats | null }) {
  const enough = stats !== null && stats.total >= MIN_PRS_FOR_MEDIAN;
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <h2 className="font-semibold mb-1">📬 PRs from outsiders</h2>
      {stats === null && <p className="text-xs text-zinc-500">We couldn&rsquo;t load these PRs this time.</p>}
      {stats && !enough && (
        <p className="text-xs text-zinc-500">
          Not enough data: {stats.total} outsider PR{stats.total === 1 ? "" : "s"} finished in the last {OUTSIDER_WINDOW_DAYS} days.
        </p>
      )}
      {stats && enough && (
        <>
          <p className="text-sm text-zinc-200">
            {stats.merged} of {stats.total} merged
          </p>
          <div className="text-xs text-zinc-400 mt-2 space-y-0.5">
            <div>Median time to merge: {formatDuration(stats.medianMergeHours)}</div>
            <div>
              Median time to first human response: {formatDuration(stats.medianReplyHours)} ({stats.answered} of {stats.total} got one)
            </div>
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            PRs merged or closed {stats.from?.slice(0, 10)} to {stats.to?.slice(0, 10)}, without bots or project members. Some
            projects merge by hand, which GitHub shows as closed.
          </p>
        </>
      )}
    </section>
  );
}

/** What the save buttons need: the repo, and the issues this user already saved in it. */
interface Saving {
  owner: string;
  repo: string;
  saved: ReadonlySet<number>;
}

function IssueRow({ m, saving }: { m: MatchedIssue; saving: Saving }) {
  return (
    <div className="flex items-start hover:bg-zinc-800/30 pr-3">
      <IssueLink m={m} />
      <div className="pt-3.5">
        <SaveIssueButton
          owner={saving.owner}
          repo={saving.repo}
          number={m.issue.number}
          initialSaved={saving.saved.has(m.issue.number)}
        />
      </div>
    </div>
  );
}

function IssueLink({ m }: { m: MatchedIssue }) {
  const issue = m.issue as Partial<SelectedIssue> & MatchedIssue["issue"];
  const age = formatAge(m.ageDays);
  // An estimate and a match mean nothing for a post that asks for no change.
  const isWork = m.nonTask !== "not_a_task";
  return (
    <a href={issue.url} target="_blank" rel="noreferrer" className="block flex-1 min-w-0 p-5 pr-2">
      <div className="flex items-start justify-between mb-2 gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-xs mono text-zinc-500 mr-2">#{issue.number}</span>
          <span className="font-medium text-sm">{issue.title}</span>
        </div>
        {isWork && (
          <span
            className={`text-xs px-2 py-0.5 rounded shrink-0 ${
              m.score.difficulty <= 2
                ? "bg-emerald-900/50 text-emerald-400"
                : m.score.difficulty === 3
                  ? "bg-amber-900/50 text-amber-400"
                  : "bg-red-900/50 text-red-400"
            }`}
          >
            {m.score.difficulty <= 2 ? "easy" : m.score.difficulty === 3 ? "medium" : "hard"} · {m.score.estimatedHours}h
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {issue.source === "labelled" && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-900/50 text-emerald-300">maintainers want help</span>
        )}
        {issue.source === "ai-estimated" && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">AI-estimated</span>
        )}
        {issue.packageName && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded mono ${
              m.packageMismatch ? "bg-red-900/40 text-red-300" : "bg-sky-900/40 text-sky-300"
            }`}
            title={m.packageMismatch ? `Needs ${issue.packageFramework}, which isn't in your skills` : undefined}
          >
            {issue.packageName}
            {m.packageMismatch ? ` · needs ${issue.packageFramework}` : ""}
          </span>
        )}
        {issue.thinDescription && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">short description</span>
        )}
        {m.stale && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">
            {m.ageDays !== undefined && m.ageDays < 365 ? "marked stale" : "quiet for over a year"}: ask if it&rsquo;s still wanted before you start
          </span>
        )}
        {m.needsDetail && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">needs more detail</span>
        )}
        {(m.blockedBy || m.missingLabel) && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">
            {m.blockedBy ? `not ready for a PR: “${m.blockedBy}” label` : `needs the “${m.missingLabel}” label first`}
          </span>
        )}
        {!!issue.mergedPrs?.length && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">
            may be done: it mentions PR #{issue.mergedPrs[0]}, which is merged
          </span>
        )}
        {m.nonTask && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300">
            {m.nonTask === "question" ? "question" : m.nonTask === "umbrella" ? "tracks several issues" : "not a task: asks for no change"}
          </span>
        )}
        {m.score.skillTags.slice(0, 4).map((t) => (
          <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-violet-900/50 text-violet-300">
            {t}
          </span>
        ))}
        <span className="text-xs text-zinc-500 ml-auto">
          {isWork && `match ${Math.round(m.matchScore * 100)}% · `}💬 {issue.commentsCount}
          {age ? ` · last activity ${age}` : ""}
        </span>
      </div>
      {issue.files && issue.files.length > 0 && (
        <div className="text-xs text-zinc-500 mt-2 break-words">
          Files named in the issue: <span className="mono text-zinc-400">{issue.files.join(", ")}</span>
        </div>
      )}
    </a>
  );
}

type IssuesNow = Promise<ReadonlyMap<number, IssueNow> | null>;

function IssueList({ matched, empty, saving }: { matched: MatchedIssue[]; empty: string; saving: Saving }) {
  return (
    <div className="divide-y divide-zinc-800">
      {matched.slice(0, 8).map((m) => (
        <IssueRow key={m.issue.number} m={m} saving={saving} />
      ))}
      {matched.length > 8 && (
        <details>
          <summary className="px-5 py-3 text-xs text-zinc-400 hover:text-white cursor-pointer">
            Show {matched.length - 8} more
          </summary>
          <div className="divide-y divide-zinc-800 border-t border-zinc-800">
            {matched.slice(8).map((m) => (
              <IssueRow key={m.issue.number} m={m} saving={saving} />
            ))}
          </div>
        </details>
      )}
      {matched.length === 0 && <div className="p-8 text-sm text-center text-zinc-500">No issues to suggest. {empty}</div>}
    </div>
  );
}

/** The same list after asking GitHub again: issues taken since the analysis are removed and counted. */
async function FreshIssueList({
  matched,
  empty,
  issuesNow,
  saving,
}: {
  matched: MatchedIssue[];
  empty: string;
  issuesNow: IssuesNow;
  saving: Saving;
}) {
  const now = await issuesNow;
  if (matched.length === 0) return <IssueList matched={matched} empty={empty} saving={saving} />;
  if (!now) {
    return (
      <>
        <p className="px-5 py-2 text-xs text-amber-300 border-b border-zinc-800">
          We couldn&rsquo;t check GitHub just now, so some of these may be taken. Look at the issue before you start.
        </p>
        <IssueList matched={matched} empty={empty} saving={saving} />
      </>
    );
  }
  const { free, taken } = splitByAvailability(matched, now);
  return (
    <>
      <div className="px-5 py-2 text-xs text-zinc-500 border-b border-zinc-800">
        Checked on GitHub just now: {free.length} of {matched.length} still open with no assignee or linked PR found.
        {taken.length > 0 && (
          <details className="mt-1">
            <summary className="cursor-pointer hover:text-white">
              {taken.length} hidden because {taken.length === 1 ? "it was" : "they were"} taken or closed since this analysis
            </summary>
            <ul className="mt-1 space-y-0.5">
              {taken.map(({ item, reason }) => (
                <li key={item.issue.number}>
                  <a href={item.issue.url} target="_blank" rel="noreferrer" className="hover:underline">
                    #{item.issue.number} {item.issue.title}
                  </a>{" "}
                  ({TAKEN_TEXT[reason]})
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <IssueList
        matched={free}
        empty="Every issue from this analysis has been taken or closed. Re-run it to find new ones."
        saving={saving}
      />
    </>
  );
}

interface MyPickProps {
  pick: MatchedIssue;
  justification?: string;
  policy?: RepoRules["policy"];
}

function MyPick({ pick, justification, policy }: MyPickProps) {
  return (
    <section className="bg-emerald-950/30 border border-emerald-900/50 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">✨</span>
        <h2 className="font-semibold">My Pick for You</h2>
      </div>
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-3 mt-2">
        <div className="text-xs mono text-zinc-500 mb-1">#{pick.issue.number}</div>
        <div className="text-sm font-medium mb-2">{pick.issue.title}</div>
        <div className="text-xs text-zinc-500 mb-3">{justification}</div>
        {policy === "discuss_first" && (
          <div className="text-xs text-amber-300 mb-3">This repo wants you to discuss first — comment on the issue before opening a PR.</div>
        )}
        {policy === "assignment_required" && (
          <div className="text-xs text-amber-300 mb-3">Ask a maintainer to assign the issue to you before starting.</div>
        )}
        <a
          href={pick.issue.url}
          target="_blank"
          rel="noreferrer"
          className="block w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm py-2 rounded-md font-medium text-center"
        >
          Open issue on GitHub ↗
        </a>
      </div>
    </section>
  );
}

async function FreshPick({ issuesNow, ...props }: MyPickProps & { issuesNow: IssuesNow }) {
  const now = await issuesNow;
  const { number, title } = props.pick.issue;
  const reason = now?.has(number) ? takenReason(now.get(number)!) : null;
  if (!reason) return <MyPick {...props} />;
  return (
    <section className="bg-zinc-900 border border-amber-900/50 rounded-xl p-5 text-sm text-zinc-400">
      <h2 className="font-semibold text-zinc-200 mb-1">Our pick is no longer free</h2>
      #{number} {title} ({TAKEN_TEXT[reason]}). Choose another from the list, or re-run the analysis.
    </section>
  );
}

function SetupSteps({ raw }: { raw: RepoRawData }) {
  if (raw.setup === undefined) return null;
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <h2 className="font-semibold mb-1">🛠️ Set it up</h2>
      <p className="text-xs text-zinc-500 mb-3">
        From the repo&rsquo;s own files, not AI. Commands run the project&rsquo;s code on your computer. Open your PR against the{" "}
        <span className="mono text-zinc-300">{raw.meta.defaultBranch}</span> branch unless the guide says otherwise.
      </p>
      {raw.setup === null && <p className="text-xs text-zinc-500">We couldn&rsquo;t read the setup files this time.</p>}
      {raw.setup?.length === 0 && <p className="text-xs text-zinc-500">No setup files we recognise. Check the README.</p>}
      <ul className="space-y-2 text-sm">
        {raw.setup?.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="text-xs text-zinc-500 w-32 shrink-0 pt-0.5">{step.label}</span>
            <div className="min-w-0">
              {step.command && <code className="mono text-xs bg-zinc-800 px-2 py-0.5 rounded">{step.command}</code>}
              {step.note && <div className="text-xs text-zinc-400 break-words mt-0.5">{step.note}</div>}
              <a href={blobUrl(raw.meta, step.file)} target="_blank" rel="noreferrer" className="block text-xs text-emerald-400 hover:underline">
                {step.file} ↗
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MergeTimeRow({ mergeTimes }: { mergeTimes: MergeTimes }) {
  const parts: Array<[string, MergeTimes["overall"]]> = [
    ["all PRs", mergeTimes.overall],
    ["docs", mergeTimes.docs],
    ["bug fixes", mergeTimes.bugfix],
    ["features", mergeTimes.feature],
  ];
  return (
    <div>
      <div className="font-semibold text-zinc-400 mb-1">Median time to merge</div>
      <div className="text-zinc-300 space-y-0.5">
        {parts.map(([label, s]) => (
          <div key={label}>
            {label}: {formatDuration(s.medianHours)}{" "}
            <span className="text-zinc-500">({s.sampleSize} PR{s.sampleSize === 1 ? "" : "s"})</span>
          </div>
        ))}
      </div>
      <div className="text-zinc-500 mt-1">
        From the last 100 merged PRs, bots excluded. Needs at least {MIN_PRS_FOR_MEDIAN} PRs.
      </div>
    </div>
  );
}

/** `raw` is missing while a run has only read the basic facts. */
function RepoFacts({ meta, languages, raw }: { meta: RepoMeta; languages: LanguageStat[]; raw?: RepoRawData }) {
  const hasNewMaintainerData = raw?.maintainers.every((m) => m.mergesLast30d !== undefined);
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
      <p className="text-sm text-zinc-400 mb-3">{meta.description ?? "No description provided."}</p>
      <div className="flex items-center gap-4 text-xs text-zinc-500 flex-wrap">
        <span className="inline-flex items-center gap-1">
          <Star className="w-3 h-3" />
          {meta.stars.toLocaleString()}
        </span>
        <span className="inline-flex items-center gap-1">
          <GitFork className="w-3 h-3" />
          {meta.forks.toLocaleString()}
        </span>
        {raw && (
          <span className="inline-flex items-center gap-1">
            <Users className="w-3 h-3" />
            {hasNewMaintainerData
              ? `${raw.maintainers.length} ${raw.maintainers.length === 1 ? "person" : "people"} merged or approved PRs in the last 30 days`
              : `${raw.maintainers.length} recent PR authors`}
          </span>
        )}
        <span>
          · {meta.openIssues.toLocaleString()} open issues
          {meta.openPullRequests === undefined ? " (includes PRs)" : ""}
        </span>
        {meta.openPullRequests !== undefined && <span>· {meta.openPullRequests.toLocaleString()} open {meta.openPullRequests === 1 ? "PR" : "PRs"}</span>}
      </div>
      {raw && <RepoHealth raw={raw} />}
      <div className="flex h-2 rounded-full overflow-hidden mt-4 bg-zinc-800">
        {languages.slice(0, 5).map((l, i) => (
          <div
            key={l.name}
            className={["bg-blue-500", "bg-yellow-400", "bg-pink-500", "bg-purple-500", "bg-zinc-600"][i]}
            style={{ width: `${l.percent}%` }}
            title={`${l.name} ${l.percent}%`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mt-2 text-zinc-500">
        {languages.slice(0, 5).map((l) => (
          <span key={l.name}>
            {l.name} {l.percent}%
          </span>
        ))}
      </div>
    </div>
  );
}

function AnalysisDashboard({ result, issuesNow, saving }: { result: FinalAnalysis; issuesNow: IssuesNow; saving: Saving }) {
  const { raw, synthesis, matched, rules, selection, failedScores, mergeTimes } = result;
  const verdict = contributionVerdict(raw.meta, rules);
  const pickBlocked = !verdict.canOpenPr;
  const myPickMatched =
    !pickBlocked && synthesis.myPick && matched.find((m) => m.issue.number === synthesis.myPick!.issueNumber);
  const onlyUncertain = matched.length > 0 && !matched.some(isReadyToStart);
  const empty = selection
    ? explainEmptySelection(selection, raw.meta.issuesEnabled)
    : "This older analysis only looked at issues labelled “good first issue” or “help wanted”. Re-run it.";
  const hidden = selection && matched.length > 0 ? describeHidden(selection) : null;
  const hasNewMaintainerData = raw.maintainers.every((m) => m.mergesLast30d !== undefined);

  return (
    <div className="space-y-6">
      {rules && <PolicyBanner rules={rules} verdict={verdict} forkOf={raw.meta.forkOf} />}

      <RepoFacts meta={raw.meta} languages={raw.languages} raw={raw} />

      <div className="bg-emerald-950/30 border border-emerald-900/50 rounded-xl p-5">
        <div className="text-xs text-emerald-400 font-medium mb-2">AI SUMMARY · tailored to your profile</div>
        <p className="text-sm leading-relaxed">{synthesis.summary}</p>
        <div className="text-xs text-zinc-500 mt-3 pt-3 border-t border-emerald-900/40 mono">
          {costLabel(synthesis)} · tokens in: {synthesis.totalTokensIn.toLocaleString()} · out:{" "}
          {synthesis.totalTokensOut.toLocaleString()}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-zinc-800">
              <h2 className="font-semibold">🎯 Matched Issues</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Ranked by skill match × approachability. Stale issues, ones with little detail or not ready for a PR, questions, posts that ask for no change,
                lists of other issues and ones that may be done already are always last.
              </p>
              {hidden && <p className="text-xs text-zinc-500 mt-0.5">{hidden}</p>}
              {onlyUncertain && (
                <p className="text-xs text-amber-300 mt-1">
                  No free issue here is clearly ready to start. Check the notes on each one, and ask in the issue before you start work.
                </p>
              )}
            </div>
            <Suspense fallback={<IssueList matched={matched} empty={empty} saving={saving} />}>
              <FreshIssueList matched={matched} empty={empty} issuesNow={issuesNow} saving={saving} />
            </Suspense>
            {failedScores && failedScores.length > 0 && (
              <div className="px-5 py-3 border-t border-zinc-800 text-xs text-zinc-500">
                <div className="font-medium text-red-400 mb-1">
                  {failedScores.length} issue{failedScores.length === 1 ? "" : "s"} could not be scored and {failedScores.length === 1 ? "is" : "are"} not ranked:
                </div>
                <ul className="space-y-0.5">
                  {failedScores.map((f) => (
                    <li key={f.issue.number}>
                      <a href={f.issue.url} target="_blank" rel="noreferrer" className="hover:underline">
                        #{f.issue.number} {f.issue.title}
                      </a>{" "}
                      — {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {rules && <Checklist rules={rules} />}
          <PrBots raw={raw} />
          <SetupSteps raw={raw} />

          <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="font-semibold mb-1">🗺️ Codebase Map</h2>
            <p className="text-xs text-zinc-500 mb-4">
              Real folders from the repo. The descriptions are AI-written from folder names, the README and the guides, not from
              reading the code.
            </p>
            <div className="space-y-1 text-sm">
              {synthesis.codebaseMap.map((e) => (
                <div key={e.path} className="flex items-start gap-3 p-2 rounded hover:bg-zinc-800/50">
                  <div className="mono text-xs text-emerald-400 w-40 shrink-0 pt-0.5">{e.path}/</div>
                  <div className="flex-1 text-xs text-zinc-400">{e.purpose}</div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      e.difficulty === "beginner"
                        ? "bg-emerald-900/50 text-emerald-300"
                        : e.difficulty === "intermediate"
                          ? "bg-amber-900/50 text-amber-300"
                          : "bg-red-900/50 text-red-300"
                    }`}
                  >
                    {e.difficulty}
                  </span>
                </div>
              ))}
              {synthesis.codebaseMap.length === 0 && <div className="text-xs text-zinc-500">No map available.</div>}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {pickBlocked && (
            <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 text-sm text-zinc-400">
              <h2 className="font-semibold text-zinc-200 mb-1">No pick for this repo</h2>
              This project doesn&rsquo;t accept pull requests from outside contributors, so we don&rsquo;t suggest one.
            </section>
          )}
          {myPickMatched && (
            <Suspense fallback={<MyPick pick={myPickMatched} justification={synthesis.myPick?.justification} policy={rules?.policy} />}>
              <FreshPick
                pick={myPickMatched}
                justification={synthesis.myPick?.justification}
                policy={rules?.policy}
                issuesNow={issuesNow}
              />
            </Suspense>
          )}

          {raw.outsiders !== undefined && <OutsiderScorecard stats={raw.outsiders} />}

          <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="font-semibold mb-1">👥 Active Maintainers</h2>
            <p className="text-xs text-zinc-500 mb-4">
              {hasNewMaintainerData
                ? "People who merged or approved PRs in the last 30 days"
                : "Older analysis: authors of recently merged PRs. Re-run to see maintainers."}
            </p>
            <div className="space-y-2">
              {raw.maintainers.slice(0, 6).map((m) => (
                <a
                  key={m.login}
                  href={`https://github.com/${m.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 hover:bg-zinc-800/50 p-1 rounded"
                >
                  {m.avatarUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.avatarUrl} alt="" className="w-8 h-8 rounded-full" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">{m.login}</div>
                    <div className="text-xs text-zinc-500">
                      {m.mergesLast30d !== undefined
                        ? `${m.mergesLast30d} merged · ${m.reviewsLast30d} approved`
                        : `${m.reviewsLast30d} merged PRs authored`}
                    </div>
                  </div>
                </a>
              ))}
              {raw.maintainers.length === 0 && <div className="text-xs text-zinc-500">No recent activity detected.</div>}
            </div>
          </section>

          <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h2 className="font-semibold mb-1">📏 Conventions</h2>
            <div className="space-y-3 text-xs mt-3">
              <ConventionRow label="PR title format" value={synthesis.conventions.prTitleFormat} rule={rules?.conventions?.prTitle} />
              <ConventionRow label="Commits" value={synthesis.conventions.commitStyle} rule={rules?.conventions?.commits} />
              <ConventionRow label="Tests" value={synthesis.conventions.testsRequired} rule={rules?.conventions?.tests} />
              {mergeTimes ? (
                <MergeTimeRow mergeTimes={mergeTimes} />
              ) : synthesis.conventions.avgMergeTime ? (
                <ConventionRow
                  label="Avg merge time (AI guess — re-run for real data)"
                  value={`docs ${synthesis.conventions.avgMergeTime.docs} · bugfix ${synthesis.conventions.avgMergeTime.bugfix} · feature ${synthesis.conventions.avgMergeTime.feature}`}
                />
              ) : null}
              {!raw.setup?.length && <ConventionRow label="Local dev" value={synthesis.conventions.localDevCommand} mono />}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ConventionRow({ label, value, mono, rule }: { label: string; value: string; mono?: boolean; rule?: QuotedRule }) {
  return (
    <div>
      <div className="font-semibold text-zinc-400 mb-1">{label}</div>
      <div className={`text-zinc-300 ${mono ? "mono bg-zinc-800 px-2 py-1 rounded" : ""}`}>{value}</div>
      {rule && (
        <div className="text-zinc-500 mt-0.5">
          <span className="italic">&ldquo;{rule.quote}&rdquo; </span>
          <a href={rule.source.url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">
            {rule.source.path} ↗
          </a>
        </div>
      )}
    </div>
  );
}
