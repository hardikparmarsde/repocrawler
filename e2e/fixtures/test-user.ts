import "../../scripts/eval/load-env";
import { readFileSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { encode } from "next-auth/jwt";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { accounts, analysisRuns, repoAnalyses, savedIssues, userSkills, users } from "../../db/schema";
import { RunLog } from "../../lib/analysis/run-log";
import { beat, createRun, dbRunStore } from "../../lib/analysis/runs";
import type { FinalAnalysis } from "../../lib/analysis/types";
import type { RepoSnapshot } from "../../lib/github";

export const TEST_USER_ID = "e2e-test-user";
const TEST_EMAIL = "e2e-test-user@repocrawler.invalid";

/** Why the full-flow test can't run here, or null if it can. */
export async function e2eBlocker(): Promise<string | null> {
  if (!process.env.GITHUB_TOKEN) return "GITHUB_TOKEN is not set in .env.local (the analysis reads GitHub with it)";
  if (!process.env.AUTH_SECRET) return "AUTH_SECRET is not set";
  try {
    await lookup(new URL(process.env.DATABASE_URL!).hostname);
  } catch {
    return "DATABASE_URL host does not resolve (check the Neon endpoint)";
  }
  return null;
}

/** Creates (or resets) a throwaway user whose GitHub token is GITHUB_TOKEN. */
export async function seedTestUser(): Promise<void> {
  await db
    .insert(users)
    .values({ id: TEST_USER_ID, email: TEST_EMAIL, name: "E2E Test", githubLogin: "e2e-test" })
    .onConflictDoNothing();
  await db.delete(repoAnalyses).where(eq(repoAnalyses.userId, TEST_USER_ID));
  await db
    .delete(accounts)
    .where(and(eq(accounts.userId, TEST_USER_ID), eq(accounts.provider, "github")));
  await db.insert(accounts).values({
    userId: TEST_USER_ID,
    type: "oauth",
    provider: "github",
    providerAccountId: "e2e-test-user",
    access_token: process.env.GITHUB_TOKEN!,
    token_type: "bearer",
    scope: "read:user,user:email",
  });
  await db.delete(userSkills).where(eq(userSkills.userId, TEST_USER_ID));
  await db.insert(userSkills).values([
    { userId: TEST_USER_ID, skill: "TypeScript", level: "4", isLanguage: 1 },
    { userId: TEST_USER_ID, skill: "React", level: "4", isLanguage: 0 },
  ]);
}

/** Deletes only the test user; accounts, skills, analyses and requests cascade. */
export async function removeTestUser(): Promise<void> {
  await db.delete(users).where(eq(users.id, TEST_USER_ID));
}

export async function analysisRowCount(owner: string, repo: string): Promise<number> {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.userId, TEST_USER_ID),
        sql`lower(${repoAnalyses.owner}) = lower(${owner})`,
        sql`lower(${repoAnalyses.repo}) = lower(${repo})`,
      ),
    );
  return rows[0]?.n ?? 0;
}

/** Session cookie for the test user, signed with AUTH_SECRET like a real sign-in. */
export async function sessionCookie(baseURL: string) {
  const name = "authjs.session-token";
  const value = await encode({
    token: { id: TEST_USER_ID, sub: TEST_USER_ID, name: "E2E Test", email: TEST_EMAIL },
    secret: process.env.AUTH_SECRET!,
    salt: name,
    maxAge: 60 * 60,
  });
  return { name, value, url: baseURL, httpOnly: true, sameSite: "Lax" as const };
}

/** An analysis that looks like it is running, without a worker or AI calls. `stop` ends its heartbeat. */
export async function seedRunningAnalysis(owner: string, repo: string): Promise<{ runId: string; log: RunLog; stop: () => void }> {
  const [row] = await db
    .insert(repoAnalyses)
    .values({ userId: TEST_USER_ID, owner, repo, status: "analyzing", startedAt: new Date() })
    .returning({ id: repoAnalyses.id });
  const runId = await createRun(row.id, {});
  const timer = setInterval(() => void beat(runId).catch(() => {}), 5_000);
  return { runId, log: new RunLog(dbRunStore(runId)), stop: () => clearInterval(timer) };
}

export async function runIds(): Promise<string[]> {
  const rows = await db
    .select({ id: analysisRuns.id })
    .from(analysisRuns)
    .innerJoin(repoAnalyses, eq(repoAnalyses.id, analysisRuns.analysisId))
    .where(eq(repoAnalyses.userId, TEST_USER_ID));
  return rows.map((r) => r.id);
}

/**
 * Gives the test user a finished analysis built from a frozen snapshot, so pages can be tested
 * without AI calls, plus one saved issue that is no longer open on GitHub.
 */
export async function seedFinishedAnalysis(owner: string, repo: string, closedIssue: number): Promise<void> {
  const { snapshot: snapshot } = JSON.parse(readFileSync(`eval/snapshots/${owner}__${repo}.json`, "utf8")) as { snapshot: RepoSnapshot };
  const issues = snapshot.candidates.filter((i) => !i.assignees?.length && !i.linkedOpenPrs?.length).slice(0, 12);
  const { meta, languages, maintainers, directoryTree, docs } = snapshot;
  const result: FinalAnalysis = {
    raw: { meta, languages, maintainers, directoryTree, docs, issues, prs: [], contributing: null, readme: null },
    synthesis: {
      summary: "Test summary",
      codebaseMap: [],
      conventions: { prTitleFormat: "", commitStyle: "", testsRequired: "", localDevCommand: "" },
      myPick: null,
      totalCostCents: 0,
      totalTokensIn: 0,
      totalTokensOut: 0,
    },
    matched: issues.map((issue, i) => ({
      // One issue whose PR seems to be merged already.
      issue: i === 1 ? { ...issue, mergedPrs: [4321] } : issue,
      score: { issueNumber: issue.number, difficulty: 2, estimatedHours: 2, skillTags: [], rationale: "" },
      matchScore: 0.5,
      rank: i + 1,
      // And one the AI says asks for no change.
      nonTask: i === 2 ? ("not_a_task" as const) : null,
    })),
    version: "e2e",
  };
  await db.insert(repoAnalyses).values({ userId: TEST_USER_ID, owner, repo, status: "complete", rawResult: result });
  await db.delete(savedIssues).where(eq(savedIssues.userId, TEST_USER_ID));
  await db.insert(savedIssues).values({ userId: TEST_USER_ID, owner, repo, issueNumber: closedIssue, title: "Already closed issue" });
}
