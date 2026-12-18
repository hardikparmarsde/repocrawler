import { db } from "@/db";
import { repoAnalyses, userSkills, accounts } from "@/db/schema";
import { and, eq, inArray, lt, or, isNull, sql } from "drizzle-orm";
import { OutOfTimeError } from "@/lib/deadline";
import { env } from "@/lib/env";
import { isCostTracked, isFreeTier, llmProvider } from "@/lib/llm";
import { fetchAllRepoData } from "./fetch";
import { extractRules, scoreIssue, synthesizeAll, type LlmUsage } from "./synthesize";
import { matchIssues } from "./match";
import { ownNames } from "./prompts";
import { computeMergeTimes } from "./merge-time";
import { reusableScores } from "./reuse";
import type { SelectedIssue } from "./select";
import type { FinalAnalysis, IssueScore, SynthesisResult, UserProfile } from "./types";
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
/** A run older than this can no longer be alive, so it is marked failed. */
export const STUCK_AFTER_MS = (ANALYSIS_MAX_DURATION_S + 60) * 1000;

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

/** Marks pending/analyzing runs that have outlived the function limit as failed. */
export async function failStuckAnalyses(userId?: string): Promise<number> {
  const cutoff = new Date(Date.now() - STUCK_AFTER_MS);
  const rows = await db
    .update(repoAnalyses)
    .set({
      status: "failed",
      errorMessage: `Timed out: no result after ${Math.round(STUCK_AFTER_MS / 60000)} minutes. Retry to run it again.`,
    })
    .where(
      and(
        inArray(repoAnalyses.status, ["pending", "analyzing"]),
        or(
          lt(repoAnalyses.startedAt, cutoff),
          and(isNull(repoAnalyses.startedAt), lt(repoAnalyses.createdAt, cutoff)),
        ),
        userId ? eq(repoAnalyses.userId, userId) : sql`true`,
      ),
    )
    .returning({ id: repoAnalyses.id });
  return rows.length;
}

type Scored =
  | ({ ok: true; issue: SelectedIssue; score: IssueScore } & LlmUsage)
  | { ok: false; issue: SelectedIssue; error: string };

export async function runAnalysis(analysisId: string): Promise<void> {
  const startedAt = Date.now();
  const deadline = (seconds: number) => startedAt + seconds * 1000;
  const elapsed = () => `${Math.round((Date.now() - startedAt) / 1000)}s`;
  const [row] = await db.select().from(repoAnalyses).where(eq(repoAnalyses.id, analysisId)).limit(1);
  if (!row) throw new Error(`Analysis ${analysisId} not found`);

  await db
    .update(repoAnalyses)
    .set({ status: "analyzing", startedAt: new Date(), errorMessage: null })
    .where(eq(repoAnalyses.id, analysisId));

  try {
    const [token, profile] = await Promise.all([loadUserGithubToken(row.userId), loadUserProfile(row.userId)]);
    const { raw, selection } = await fetchAllRepoData(row.owner, row.repo, token);

    const { rules, usage: rulesUsage } = await extractRules(raw, deadline(RULES_BY_S));

    const known = reusableScores(row.rawResult as FinalAnalysis | null, raw.issues);

    console.log(
      `[runAnalysis] ${row.owner}/${row.repo}: scoring ${raw.issues.length - known.size} of ${raw.issues.length} issues, the rest are unchanged (${llmProvider("scorer")}, concurrency ${env.SCORE_CONCURRENCY}) after ${elapsed()}`,
    );
    const scored = await limitParallel(raw.issues, env.SCORE_CONCURRENCY, async (issue): Promise<Scored> => {
      const score = known.get(issue.number);
      if (score) return { ok: true, issue, score, costCents: 0, tokensIn: 0, tokensOut: 0 };
      try {
        return { ok: true, issue, ...(await scoreIssue(raw, issue, rules, deadline(SCORES_BY_S))) };
      } catch (e) {
        const error =
          e instanceof OutOfTimeError
            ? "the analysis ran out of time"
            : e instanceof Error
              ? e.message.slice(0, 200)
              : String(e);
        console.log(`[runAnalysis]   ✗ #${issue.number}: ${error}`);
        return { ok: false, issue, error };
      }
    });
    const ok = scored.filter((s): s is Extract<Scored, { ok: true }> => s.ok);
    const failedScores = scored
      .filter((s): s is Extract<Scored, { ok: false }> => !s.ok)
      .map(({ issue, error }) => ({ issue, error }));

    console.log(`[runAnalysis] ${row.owner}/${row.repo}: ${ok.length} of ${scored.length} scored after ${elapsed()}`);

    const matched = matchIssues(raw.issues, ok.map((s) => s.score), profile, {
      ownNames: ownNames(raw),
      requiredLabel: rules.requiredLabel,
    });

    let synthesis: SynthesisResult;
    try {
      synthesis = await synthesizeAll(raw, profile, matched, rules, deadline(SUMMARY_BY_S));
    } catch (e) {
      synthesis = {
        summary: `The AI summary could not be generated (${e instanceof Error ? e.message.slice(0, 120) : "unknown error"}). Matched issues below are still valid.`,
        codebaseMap: [],
        conventions: { prTitleFormat: "not checked", commitStyle: "not checked", testsRequired: "not checked", localDevCommand: "see README" },
        myPick: null,
        totalCostCents: 0,
        totalTokensIn: 0,
        totalTokensOut: 0,
        provider: llmProvider("synthesizer"),
        freeTier: isFreeTier(),
        costTracked: isCostTracked(),
      };
    }

    const usages: LlmUsage[] = [rulesUsage, ...ok, synthesisUsage(synthesis)];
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
      .where(eq(repoAnalyses.id, analysisId));
    console.log(`[runAnalysis] ${row.owner}/${row.repo}: complete after ${elapsed()}`);
  } catch (err) {
    await db
      .update(repoAnalyses)
      .set({ status: "failed", errorMessage: err instanceof Error ? err.message : String(err) })
      .where(eq(repoAnalyses.id, analysisId));
    throw err;
  }
}

function synthesisUsage(s: SynthesisResult): LlmUsage {
  return { costCents: s.totalCostCents, tokensIn: s.totalTokensIn, tokensOut: s.totalTokensOut };
}
