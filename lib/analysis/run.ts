import { db } from "@/db";
import { analysisRuns, repoAnalyses, userSkills, accounts } from "@/db/schema";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { OutOfTimeError } from "@/lib/deadline";
import { env } from "@/lib/env";
import { isCostTracked, llmProvider } from "@/lib/llm";
import { fetchAllRepoData } from "./fetch";
import { describeFailure } from "./failure";
import type { StepId } from "./progress";
import { reusableScores } from "./reuse";
import { RunLog } from "./run-log";
import { beat, dbRunStore, endRun } from "./runs";
import { extractRules, scoreIssue, synthesizeAll } from "./synthesize";
import { matchIssues } from "./match";
import { ownNames } from "./prompts";
import { computeMergeTimes } from "./merge-time";
import type { SelectedIssue } from "./select";
import type { Checkpoint, FinalAnalysis, LlmUsage, UserProfile } from "./types";
import { PROMPT_VERSION } from "./types";

/** Vercel function limit used by the pages that start analyses (Hobby plan max). */
export const ANALYSIS_MAX_DURATION_S = 300;
/**
 * When each step must be done, in seconds from the start. Vercel kills a run at the limit and
 * everything is lost, so each step stops early enough for the next one and for saving the result.
 */
const RULES_BY_S = 80;
const SCORES_BY_S = 215;
const SUMMARY_BY_S = ANALYSIS_MAX_DURATION_S - 25;
const HEARTBEAT_MS = 5_000;
/** A worker silent for this long (12 missed heartbeats) is gone, so its run is marked failed. */
const DEAD_AFTER_S = 60;

export async function loadUserProfile(userId: string): Promise<UserProfile> {
  const rows = await db.select().from(userSkills).where(eq(userSkills.userId, userId));
  return {
    skills: rows.map((r) => ({
      skill: r.skill,
      level: Number(r.level) as 1 | 2 | 3 | 4 | 5,
      isLanguage: Boolean(r.isLanguage),
    })),
  };
}

export async function loadUserGithubToken(userId: string): Promise<string | undefined> {
  const [row] = await db
    .select({ accessToken: accounts.access_token })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.provider, "github")))
    .limit(1);
  return row?.accessToken ?? undefined;
}

export async function limitParallel<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Marks analyses whose worker has gone silent as failed. Slow ones that still report in are left alone. */
export async function failStuckAnalyses(userId?: string): Promise<number> {
  const cutoff = sql`now() - make_interval(secs => ${DEAD_AFTER_S})`;
  const rows = await db
    .update(repoAnalyses)
    .set({
      status: "failed",
      errorMessage: "The server stopped before this was finished. Finished parts are saved, so you can retry from there.",
    })
    .where(
      and(
        inArray(repoAnalyses.status, ["pending", "analyzing"]),
        lt(sql`coalesce(${repoAnalyses.startedAt}, ${repoAnalyses.createdAt})`, cutoff),
        sql`not exists (
          select 1 from ${analysisRuns}
          where ${analysisRuns.analysisId} = ${repoAnalyses.id} and ${analysisRuns.endedAt} is null and ${analysisRuns.heartbeatAt} > ${cutoff}
        )`,
        userId ? eq(repoAnalyses.userId, userId) : undefined,
      ),
    )
    .returning({ id: repoAnalyses.id });
  return rows.length;
}

/** The run was cancelled or replaced: stop without touching the analysis. */
class RunStoppedError extends Error {}

const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

export async function runAnalysis(runId: string): Promise<void> {
  const startedAt = Date.now();
  const deadline = (seconds: number) => startedAt + seconds * 1000;
  const [found] = await db
    .select({ analysis: repoAnalyses, checkpoint: analysisRuns.checkpoint })
    .from(analysisRuns)
    .innerJoin(repoAnalyses, eq(repoAnalyses.id, analysisRuns.analysisId))
    .where(eq(analysisRuns.id, runId));
  if (!found || !(await beat(runId))) return;
  const { analysis: row } = found;
  const saved = found.checkpoint as Partial<Checkpoint>;
  const name = `${row.owner}/${row.repo}`;
  const elapsed = () => `${Math.round((Date.now() - startedAt) / 1000)}s`;

  const log = new RunLog(dbRunStore(runId));
  let step: StepId = "details";
  const start = (next: StepId) => {
    step = next;
    log.start(next);
  };
  const kept = (id: StepId) => log.done(id, "kept from the last run");

  let stop: (e: RunStoppedError) => void = () => {};
  let isStopped = false;
  const stopped = new Promise<never>((_, reject) => {
    stop = reject;
  });
  stopped.catch(() => {
    isStopped = true;
  });
  /** Waits for `work`, but gives up as soon as the run is cancelled. */
  const unlessStopped = <T>(work: Promise<T>) => Promise.race([work, stopped]);
  const heartbeat = setInterval(() => {
    beat(runId).then(
      (alive) => {
        if (!alive) stop(new RunStoppedError());
      },
      (e) => console.error("[runAnalysis] heartbeat failed", e),
    );
  }, HEARTBEAT_MS);

  try {
    await db
      .update(repoAnalyses)
      .set({ status: "analyzing", errorMessage: null })
      .where(and(eq(repoAnalyses.id, row.id), eq(repoAnalyses.status, "pending")));
    const [token, profile] = await Promise.all([loadUserGithubToken(row.userId), loadUserProfile(row.userId)]);

    let repo = saved.repo;
    if (repo) {
      kept("details");
      kept("repo");
    } else {
      start("details");
      repo = await unlessStopped(
        fetchAllRepoData(row.owner, row.repo, token, (overview) => {
          log.save({ overview });
          log.done("details");
          log.say(`Fetched repo details: ${plural(overview.meta.openIssues, "open issue")}, ${plural(overview.meta.openPullRequests ?? 0, "open PR")}`);
          start("repo");
        }),
      );
      log.save({ repo });
      const docs = Object.values(repo.raw.docs ?? {}).flatMap((d) => (d ? [d.path] : []));
      if (docs.length > 0) log.say(`Read ${docs.join(", ")}`);
      log.say(`Read the last ${plural(repo.raw.prs.length, "merged PR")}`);
      log.say(`Checked ${plural(repo.selection.checked, "open issue")} and picked ${repo.raw.issues.length} to score`);
      log.done("repo", plural(repo.selection.checked, "issue"));
    }
    const { raw, selection } = repo;

    let rulesResult = saved.rules;
    if (rulesResult && rulesResult.rules.status !== "failed") {
      kept("rules");
    } else {
      start("rules");
      rulesResult = await unlessStopped(extractRules(raw, deadline(RULES_BY_S)));
      log.save({ rules: rulesResult });
      const { status, checklist } = rulesResult.rules;
      log.say(
        status === "failed"
          ? "Couldn't read the contribution rules this time"
          : status === "no_sources"
            ? "Found no contributing guide"
            : `Found ${plural(checklist.length, "thing")} to do before opening a PR`,
      );
      log.done("rules", status === "failed" ? "couldn't read the guide" : undefined);
    }
    const { rules, usage: rulesUsage } = rulesResult;

    const issues: SelectedIssue[] = raw.issues;
    const total = issues.length;
    const scores = [...(saved.scores ?? [])];
    const known = new Set(scores.map((s) => s.score.issueNumber));
    // Issues that haven't changed since the last finished report keep their score too.
    for (const [number, score] of reusableScores(row.rawResult as FinalAnalysis | null, issues)) {
      if (known.has(number)) continue;
      known.add(number);
      scores.push({ score, costCents: 0, tokensIn: 0, tokensOut: 0 });
    }
    const toScore = issues.filter((i) => !known.has(i.number));
    const failures: Array<{ issue: SelectedIssue; cause: unknown }> = [];
    console.log(
      `[runAnalysis] ${name}: scoring ${toScore.length} of ${total} issues (${llmProvider("scorer")}, concurrency ${env.SCORE_CONCURRENCY}) after ${elapsed()}`,
    );
    start("score");
    if (known.size > 0) log.say(`Kept ${plural(known.size, "score")} from before`);
    const count = () => log.emit({ type: "counter", step: "score", done: scores.length + failures.length, total });
    count();
    await unlessStopped(
      limitParallel(toScore, env.SCORE_CONCURRENCY, async (issue) => {
        if (isStopped) return;
        try {
          const score = await scoreIssue(raw, issue, rules, deadline(SCORES_BY_S));
          // Cancelled while the AI was answering: the run may already be gone, so record nothing.
          if (isStopped) return;
          scores.push(score);
          log.save({ scores: [...scores] });
          log.say(`Scored #${issue.number} ${issue.title}`);
        } catch (cause) {
          if (isStopped) return;
          console.log(`[runAnalysis]   ✗ #${issue.number}: ${cause instanceof Error ? cause.message.slice(0, 200) : cause}`);
          failures.push({ issue, cause });
          log.say(`Couldn't score #${issue.number}`);
        }
        count();
      }),
    );
    console.log(`[runAnalysis] ${name}: ${scores.length} of ${total} scored after ${elapsed()}`);
    if (total > 0 && scores.length === 0) throw failures[0].cause;
    const failedScores = failures.map(({ issue, cause }) => ({
      issue,
      error: cause instanceof OutOfTimeError ? "the analysis ran out of time" : describeFailure(cause),
    }));

    const matched = matchIssues(raw.issues, scores.map((s) => s.score), profile, {
      ownNames: ownNames(raw),
      requiredLabel: rules.requiredLabel,
    });
    log.save({ matched });
    log.done("score", failures.length > 0 ? `${failures.length} couldn't be scored` : undefined);

    start("report");
    const synthesis = await unlessStopped(synthesizeAll(raw, profile, matched, rules, deadline(SUMMARY_BY_S)));
    log.say("Wrote the summary and folder map");
    log.done("report");

    const usages: LlmUsage[] = [
      rulesUsage,
      ...scores,
      { costCents: synthesis.totalCostCents, tokensIn: synthesis.totalTokensIn, tokensOut: synthesis.totalTokensOut },
    ];
    const totalCostCents = usages.reduce((a, u) => a + u.costCents, 0);
    const totalTokensIn = usages.reduce((a, u) => a + u.tokensIn, 0);
    const totalTokensOut = usages.reduce((a, u) => a + u.tokensOut, 0);

    const finalResult: FinalAnalysis = {
      raw,
      synthesis: { ...synthesis, totalCostCents, totalTokensIn, totalTokensOut },
      matched,
      version: PROMPT_VERSION,
      selection,
      failedScores,
      rules,
      mergeTimes: computeMergeTimes(raw.prs),
    };

    await log.settled();
    if (!(await endRun(runId))) return;
    await db
      .update(repoAnalyses)
      .set({
        status: "complete",
        analyzedAt: new Date(),
        summary: synthesis.summary,
        rawResult: finalResult,
        tokensIn: totalTokensIn,
        tokensOut: totalTokensOut,
        costCents: isCostTracked() ? Math.round(totalCostCents) : null,
      })
      .where(eq(repoAnalyses.id, row.id));
    await db.update(analysisRuns).set({ checkpoint: {} }).where(eq(analysisRuns.id, runId));
    console.log(`[runAnalysis] ${name}: complete after ${elapsed()}`);
  } catch (err) {
    if (err instanceof RunStoppedError) {
      console.log(`[runAnalysis] ${name}: stopped after ${elapsed()}`);
      return;
    }
    const message = describeFailure(err);
    log.emit({ type: "step", step, status: "failed", error: message });
    await log.settled();
    // If saving the report itself failed, this run has already ended and the stuck check marks it failed.
    if (await endRun(runId)) {
      await db.update(repoAnalyses).set({ status: "failed", errorMessage: message }).where(eq(repoAnalyses.id, row.id));
    }
    throw err;
  } finally {
    clearInterval(heartbeat);
  }
}
