import { NextResponse } from "next/server";
import { failStuckAnalyses } from "@/lib/analysis/run";

// Called by a cron job (e.g. Vercel Cron). Marks analyses that have outlived the
// function time limit as failed so the UI offers a retry instead of spinning forever.
// Protect with CRON_SECRET to prevent abuse.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  const failed = await failStuckAnalyses();
  return NextResponse.json({ failed });
}
