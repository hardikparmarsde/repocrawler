import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { analysisRuns, repoAnalyses } from "@/db/schema";
import { failStuckAnalyses } from "@/lib/analysis/run";
import { loadEvents } from "@/lib/analysis/runs";

export const maxDuration = 300;
/** Closes before the function limit; the browser reconnects and continues after the last event it got. */
const STREAM_FOR_MS = 280_000;
const CHECK_EVERY_MS = 1_000;
const STUCK_CHECK_EVERY_MS = 15_000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function runStatus(runId: string, userId: string) {
  const [row] = await db
    .select({ status: repoAnalyses.status })
    .from(analysisRuns)
    .innerJoin(repoAnalyses, eq(repoAnalyses.id, analysisRuns.analysisId))
    .where(and(eq(analysisRuns.id, runId), eq(repoAnalyses.userId, userId)));
  return row?.status ?? null;
}

/** Server-Sent Events with everything a run does, ending with an "end" event that carries its status. */
export async function GET(req: Request, ctx: RouteContext<"/api/runs/[runId]/events">) {
  const { runId } = await ctx.params;
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response("Unauthorized", { status: 401 });
  if (!UUID.test(runId) || !(await runStatus(runId, userId))) return new Response("Not found", { status: 404 });

  const resumeAt = req.headers.get("last-event-id") ?? new URL(req.url).searchParams.get("after");
  let last = Number(resumeAt) || 0;
  const closeAt = Date.now() + STREAM_FOR_MS;
  let nextStuckCheck = Date.now() + STUCK_CHECK_EVERY_MS;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      try {
        send("retry: 2000\n\n");
        while (!req.signal.aborted && Date.now() < closeAt) {
          // The status is read first: whatever was written before the run ended is then sent before "end".
          const status = await runStatus(runId, userId);
          for (const { seq, event } of await loadEvents(runId, last)) {
            send(`id: ${seq}\ndata: ${JSON.stringify({ seq, event })}\n\n`);
            last = seq;
          }
          if (status !== "pending" && status !== "analyzing") {
            send(`event: end\ndata: ${status ?? "replaced"}\n\n`);
            break;
          }
          if (Date.now() > nextStuckCheck) {
            nextStuckCheck = Date.now() + STUCK_CHECK_EVERY_MS;
            await failStuckAnalyses(userId);
            send(": still here\n\n");
          }
          await new Promise((r) => setTimeout(r, CHECK_EVERY_MS));
        }
        controller.close();
      } catch (e) {
        if (req.signal.aborted) return;
        console.error("[run events]", e);
        controller.error(e);
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
