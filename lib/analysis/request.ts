import { after } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { analysisRequests, repoAnalyses } from "@/db/schema";
import { githubClient, resolveRepo } from "@/lib/github";
import { getUserRateLimitStatus } from "@/lib/rate-limit";
import { loadUserGithubToken, runAnalysis } from "./run";

export type RequestResult =
  | { ok: true; owner: string; repo: string }
  | { ok: false; error: "rate_limit" | "not_found" | "in_progress" };

/** Finds the user's analysis row for a repo regardless of how the name was typed. */
export async function findAnalysis(userId: string, owner: string, repo: string) {
  const [row] = await db
    .select()
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.userId, userId),
        sql`lower(${repoAnalyses.owner}) = lower(${owner})`,
        sql`lower(${repoAnalyses.repo}) = lower(${repo})`,
      ),
    )
    .orderBy(sql`(${repoAnalyses.owner} = ${owner} and ${repoAnalyses.repo} = ${repo}) desc`)
    .limit(1);
  return row ?? null;
}

/**
 * Starts (or re-runs) an analysis. Must be called from a server action so the
 * background run is attached to that request via `after()`.
 */
export async function requestAnalysis(userId: string, input: { owner: string; repo: string }): Promise<RequestResult> {
  const token = await loadUserGithubToken(userId);
  const canonical = await resolveRepo(await githubClient(token), input.owner, input.repo);
  if (!canonical) return { ok: false, error: "not_found" };

  const existing = await findAnalysis(userId, canonical.owner, canonical.repo);
  if (existing && (existing.status === "pending" || existing.status === "analyzing")) {
    return { ok: false, error: "in_progress" };
  }

  const status = await getUserRateLimitStatus(userId);
  if (status.isLimited) return { ok: false, error: "rate_limit" };

  await db.insert(analysisRequests).values({ userId, ...canonical });

  const now = new Date();
  let id: string;
  if (existing) {
    await db
      .update(repoAnalyses)
      .set({ ...canonical, status: "pending", errorMessage: null, startedAt: now })
      .where(eq(repoAnalyses.id, existing.id));
    id = existing.id;
  } else {
    const [row] = await db
      .insert(repoAnalyses)
      .values({ userId, ...canonical, status: "pending", startedAt: now })
      .returning({ id: repoAnalyses.id });
    id = row.id;
  }

  after(async () => {
    try {
      await runAnalysis(id);
    } catch (err) {
      console.error("Analysis failed", id, err);
    }
  });

  return { ok: true, ...canonical };
}
