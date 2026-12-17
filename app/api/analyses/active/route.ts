import { auth } from "@/auth";
import { db } from "@/db";
import { repoAnalyses } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ analyses: [] });

  const active = await db
    .select({
      id: repoAnalyses.id,
      owner: repoAnalyses.owner,
      repo: repoAnalyses.repo,
      status: repoAnalyses.status,
    })
    .from(repoAnalyses)
    .where(
      and(
        eq(repoAnalyses.userId, session.user.id),
        inArray(repoAnalyses.status, ["pending", "analyzing"]),
      ),
    );

  return NextResponse.json({ analyses: active });
}
