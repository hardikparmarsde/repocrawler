import { db } from "@/db";
import { repoAnalyses } from "@/db/schema";
import { and, eq, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { after } from "next/server";
import { runAnalysis } from "@/lib/analysis/run";

// Called by a cron job (e.g. Vercel Cron, uptime monitor) every 5 minutes.
// Resets analyses stuck in "analyzing" for >5 min and re-queues them.
// Protect with CRON_SECRET to prevent abuse.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const stuckCutoff = new Date(Date.now() - 5 * 60 * 1000);

  // Find rows stuck in "analyzing" that were last updated >5 min ago.
  // We use createdAt as the proxy since there's no updatedAt on repoAnalyses.
  const stuck = await db
    .select({ id: repoAnalyses.id })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.status, "analyzing"),
        lte(repoAnalyses.createdAt, stuckCutoff),
      ),
    );

  for (const row of stuck) {
    await db
      .update(repoAnalyses)
      .set({ status: "pending", errorMessage: null })
      .where(eq(repoAnalyses.id, row.id));

    after(async () => {
      try {
        await runAnalysis(row.id);
      } catch (err) {
        console.error("[cron/cleanup] re-queued analysis failed", row.id, err);
      }
    });
  }

  return NextResponse.json({ reset: stuck.length });
}
