"use server";

import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { savedIssues } from "@/db/schema";
import { findAnalysis } from "@/lib/analysis/request";
import { latestRun } from "@/lib/analysis/runs";
import type { FinalAnalysis } from "@/lib/analysis/types";

/** `changed` is set when it worked. The page isn't refreshed here: the button would wait for all of it. */
export type SaveIssueState = { saved: boolean; changed?: boolean; error?: string };

/** Saves the issue when it isn't saved yet, and removes it when it is. */
export async function toggleSavedIssue(prev: SaveIssueState, formData: FormData): Promise<SaveIssueState> {
  const session = await auth();
  if (!session?.user?.id) return { saved: prev.saved, error: "Please sign in again." };
  const userId = session.user.id;

  const owner = String(formData.get("owner") ?? "");
  const repo = String(formData.get("repo") ?? "");
  const issueNumber = Number(formData.get("number"));
  const save = formData.get("save") === "1";
  // Postgres integers stop at 2^31 - 1.
  if (!owner || !repo || !Number.isInteger(issueNumber) || issueNumber < 1 || issueNumber > 2_147_483_647) {
    return { saved: prev.saved, error: "That issue can't be saved." };
  }

  if (save) {
    // The title comes from the user's own analysis, so a made-up request can't store other text.
    const analysis = await findAnalysis(userId, owner, repo);
    const result = analysis?.rawResult as FinalAnalysis | null | undefined;
    const isIssue = (m: FinalAnalysis["matched"][number]) => m.issue.number === issueNumber;
    // Matches of an unfinished run can be saved too.
    const match = result?.matched.find(isIssue) ?? (analysis && (await latestRun(analysis.id))?.checkpoint.matched?.find(isIssue));
    if (!analysis || !match) return { saved: false, error: "This issue isn't in your latest analysis. Reload the page." };
    await db
      .insert(savedIssues)
      .values({ userId, owner: analysis.owner, repo: analysis.repo, issueNumber, title: match.issue.title })
      .onConflictDoNothing();
  } else {
    await db
      .delete(savedIssues)
      .where(
        and(
          eq(savedIssues.userId, userId),
          eq(savedIssues.owner, owner),
          eq(savedIssues.repo, repo),
          eq(savedIssues.issueNumber, issueNumber),
        ),
      );
  }

  return { saved: save, changed: true };
}
