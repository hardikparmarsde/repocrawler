import { Suspense } from "react";
import type { InferSelectModel } from "drizzle-orm";
import type { savedIssues } from "@/db/schema";
import { SaveIssueButton } from "@/components/save-issue-button";
import { groupByRepo, savedIssueStatus } from "@/lib/analysis/saved-issues";
import type { IssueNow } from "@/lib/analysis/still-free";
import { fetchIssuesNow, githubClient } from "@/lib/github";

type SavedIssue = InferSelectModel<typeof savedIssues>;
type IssuesNow = ReadonlyMap<number, IssueNow> | null;

/** Null when GitHub doesn't answer: the page must still load. */
async function checkRepo(group: SavedIssue[], token?: string): Promise<IssuesNow> {
  const { owner, repo } = group[0];
  try {
    return await fetchIssuesNow(await githubClient(token), owner, repo, group.map((s) => s.issueNumber), 8_000);
  } catch (e) {
    console.log(`[saved issues] ${owner}/${repo}: check failed: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    return null;
  }
}

const COLOR = { free: "text-zinc-500", mine: "text-emerald-400", taken: "text-amber-300" };

async function StatusNote({ number, issuesNow, ownPrs }: { number: number; issuesNow: Promise<IssuesNow>; ownPrs: ReadonlySet<number> }) {
  const now = await issuesNow;
  if (!now?.has(number)) return <div className="text-xs mt-1 text-zinc-500">Couldn&rsquo;t check GitHub just now</div>;
  const { kind, text } = savedIssueStatus(now.get(number)!, ownPrs);
  return <div className={`text-xs mt-1 ${COLOR[kind]}`}>{text}</div>;
}

interface SavedIssuesProps {
  saved: SavedIssue[];
  trackedPrs: Array<{ owner: string; repo: string; prNumber: number }>;
  token?: string;
}

export function SavedIssues({ saved, trackedPrs, token }: SavedIssuesProps) {
  if (saved.length === 0) return null;
  return (
    <section id="saved-issues" className="mb-8">
      <h2 className="font-semibold">Saved issues</h2>
      <p className="text-xs text-zinc-500 mt-0.5 mb-3">Checked on GitHub each time you open this page, so you can see if someone else took one.</p>
      <div className="divide-y divide-zinc-800 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        {groupByRepo(saved).flatMap((group) => {
          const issuesNow = checkRepo(group, token);
          const name = `${group[0].owner}/${group[0].repo}`.toLowerCase();
          const ownPrs = new Set(trackedPrs.filter((p) => `${p.owner}/${p.repo}`.toLowerCase() === name).map((p) => p.prNumber));
          return group.map((s) => (
            <div key={s.id} className="flex items-center hover:bg-zinc-800/30 pr-3">
              <a
                href={`https://github.com/${s.owner}/${s.repo}/issues/${s.issueNumber}`}
                target="_blank"
                rel="noreferrer"
                className="block flex-1 min-w-0 p-4"
              >
                <div className="text-sm font-medium truncate">{s.title}</div>
                <div className="text-xs text-zinc-500 font-mono mt-0.5">
                  {s.owner}/{s.repo} #{s.issueNumber}
                </div>
                <Suspense fallback={<div className="text-xs mt-1 text-zinc-600">Checking GitHub…</div>}>
                  <StatusNote number={s.issueNumber} issuesNow={issuesNow} ownPrs={ownPrs} />
                </Suspense>
              </a>
              <SaveIssueButton owner={s.owner} repo={s.repo} number={s.issueNumber} initialSaved inSavedList />
            </div>
          ));
        })}
      </div>
    </section>
  );
}
