import { and, asc, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { analysisEvents, analysisRuns, repoAnalyses } from "@/db/schema";
import { CANCELLED_MESSAGE } from "./failure";
import type { StoredEvent, TimedEvent } from "./progress";
import type { RunStore } from "./run-log";
import type { Checkpoint } from "./types";

/** Starts a run in place of any earlier one. Events and results of the old run are deleted with it. */
export async function createRun(analysisId: string, checkpoint: Partial<Checkpoint>): Promise<string> {
  await db.delete(analysisRuns).where(eq(analysisRuns.analysisId, analysisId));
  const [run] = await db.insert(analysisRuns).values({ analysisId, checkpoint }).returning({ id: analysisRuns.id });
  return run.id;
}

export async function latestRun(analysisId: string) {
  const [run] = await db
    .select()
    .from(analysisRuns)
    .where(eq(analysisRuns.analysisId, analysisId))
    .orderBy(desc(analysisRuns.createdAt))
    .limit(1);
  return run ? { ...run, checkpoint: run.checkpoint as Partial<Checkpoint> } : null;
}

export async function loadEvents(runId: string, after = 0): Promise<StoredEvent[]> {
  const rows = await db
    .select({ seq: analysisEvents.seq, event: analysisEvents.event })
    .from(analysisEvents)
    .where(and(eq(analysisEvents.runId, runId), gt(analysisEvents.seq, after)))
    .orderBy(asc(analysisEvents.seq));
  return rows.map((r) => ({ seq: r.seq, event: r.event as TimedEvent }));
}

/** Says the worker is alive. False when the run was cancelled or replaced, so the worker must stop. */
export async function beat(runId: string): Promise<boolean> {
  const rows = await db
    .update(analysisRuns)
    .set({ heartbeatAt: sql`now()` })
    .where(and(eq(analysisRuns.id, runId), isNull(analysisRuns.endedAt)))
    .returning({ id: analysisRuns.id });
  return rows.length > 0;
}

/** Ends a run. True only for the one caller that ended it, who may then set the analysis's status. */
export async function endRun(runId: string): Promise<boolean> {
  const rows = await db
    .update(analysisRuns)
    .set({ endedAt: sql`now()` })
    .where(and(eq(analysisRuns.id, runId), isNull(analysisRuns.endedAt)))
    .returning({ id: analysisRuns.id });
  return rows.length > 0;
}

export async function cancelRun(userId: string, runId: string): Promise<void> {
  const [owned] = await db
    .select({ analysisId: analysisRuns.analysisId })
    .from(analysisRuns)
    .innerJoin(repoAnalyses, eq(repoAnalyses.id, analysisRuns.analysisId))
    .where(and(eq(analysisRuns.id, runId), eq(repoAnalyses.userId, userId)));
  if (!owned || !(await endRun(runId))) return;
  await db
    .update(repoAnalyses)
    .set({ status: "failed", errorMessage: CANCELLED_MESSAGE })
    .where(and(eq(repoAnalyses.id, owned.analysisId), inArray(repoAnalyses.status, ["pending", "analyzing"])));
}

export function dbRunStore(runId: string): RunStore {
  return {
    async addEvents(events) {
      await db.insert(analysisEvents).values(events.map((event) => ({ runId, event })));
    },
    async save(part) {
      await db
        .update(analysisRuns)
        .set({ checkpoint: sql`${analysisRuns.checkpoint} || ${JSON.stringify(part)}::jsonb` })
        .where(eq(analysisRuns.id, runId));
    },
  };
}

const MIN_RUNS_FOR_ESTIMATE = 5;

/** How long recent analyses took, in whole minutes padded upwards; null without enough of them. */
export async function usualMinutes(): Promise<{ min: number; max: number } | null> {
  const seconds = sql`extract(epoch from ${repoAnalyses.analyzedAt} - ${repoAnalyses.startedAt})`;
  const [row] = await db
    .select({
      n: sql<number>`count(*)::int`,
      typical: sql<number>`percentile_cont(0.5) within group (order by ${seconds})::float8`,
      slow: sql<number>`percentile_cont(0.9) within group (order by ${seconds})::float8`,
    })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.status, "complete"),
        gt(repoAnalyses.analyzedAt, sql`${repoAnalyses.startedAt}`),
        gt(repoAnalyses.analyzedAt, sql`now() - interval '30 days'`),
      ),
    );
  if (!row || row.n < MIN_RUNS_FOR_ESTIMATE) return null;
  const min = Math.max(1, Math.floor(row.typical / 60));
  return { min, max: Math.max(min + 1, Math.ceil(row.slow / 60) + 1) };
}
