import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { failStuckAnalyses } from "@/lib/analysis/run";

// Called daily by Vercel Cron (vercel.json), which sends `Authorization: Bearer $CRON_SECRET`.
// Marks analyses that have outlived the function time limit as failed so the UI offers a
// retry instead of spinning forever. The analyze pages also do this for the signed-in user
// on every load, so this is a backstop for runs nobody is looking at.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!matches(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const failed = await failStuckAnalyses();
  return NextResponse.json({ failed });
}

function matches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
