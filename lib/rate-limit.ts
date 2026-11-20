import { db } from "@/db";
import { repoAnalyses } from "@/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";

/**
 * Per-user daily rate limit for starting new analyses.
 *
 * Keeps our Gemini free-tier quota safe when the app is public.
 * Not a hard infra limit — just a product-level guardrail.
 *
 * Counts only analyses the user *created* in the last 24 hours
 * (rolling window, not calendar day — feels more fair to users).
 */
export const DAILY_ANALYSIS_LIMIT = 3;

export interface RateLimitStatus {
  used: number;
  limit: number;
  remaining: number;
  resetsAt: Date | null;
  isLimited: boolean;
}

export async function getUserRateLimitStatus(
  userId: string,
): Promise<RateLimitStatus> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      count: sql<number>`count(*)::int`,
      oldestInWindow: sql<Date | null>`min(${repoAnalyses.createdAt})`,
    })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.userId, userId),
        gte(repoAnalyses.createdAt, since),
      ),
    );

  const used = rows[0]?.count ?? 0;
  const oldest = rows[0]?.oldestInWindow ?? null;

  // Reset time = 24h after the oldest analysis in the current window.
  const resetsAt = oldest
    ? new Date(new Date(oldest).getTime() + 24 * 60 * 60 * 1000)
    : null;

  return {
    used,
    limit: DAILY_ANALYSIS_LIMIT,
    remaining: Math.max(0, DAILY_ANALYSIS_LIMIT - used),
    resetsAt,
    isLimited: used >= DAILY_ANALYSIS_LIMIT,
  };
}

/** Human-friendly "resets in Xh Ym" string. Null if no reset time. */
export function formatResetTime(resetsAt: Date | null): string | null {
  if (!resetsAt) return null;
  const ms = resetsAt.getTime() - Date.now();
  if (ms <= 0) return "now";
  const hours = Math.floor(ms / (60 * 60 * 1000));
  const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
