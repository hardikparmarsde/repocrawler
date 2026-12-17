import { db } from "@/db";
import { analysisRequests } from "@/db/schema";
import { env } from "@/lib/env";
import { and, eq, gte, sql } from "drizzle-orm";
import { computeRateLimitStatus, type RateLimitStatus } from "./rate-limit-core";

export { formatResetTime, type RateLimitStatus } from "./rate-limit-core";

/**
 * Optional per-user limit on analysis starts (re-runs included) over a rolling 24h window.
 * Controlled by DAILY_ANALYSIS_LIMIT; unset or 0 disables it.
 */
export async function getUserRateLimitStatus(userId: string): Promise<RateLimitStatus> {
  const limit = env.DAILY_ANALYSIS_LIMIT || null;
  if (limit === null) return computeRateLimitStatus(0, null, null);

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      count: sql<number>`count(*)::int`,
      oldestInWindow: sql<string | null>`min(${analysisRequests.createdAt})`,
    })
    .from(analysisRequests)
    .where(and(eq(analysisRequests.userId, userId), gte(analysisRequests.createdAt, since)));

  const oldest = rows[0]?.oldestInWindow ? new Date(rows[0].oldestInWindow) : null;
  return computeRateLimitStatus(rows[0]?.count ?? 0, oldest, limit);
}
