import { existingFiles, githubClient, fetchMergedAt, fetchOutsiderPrs, fetchRepoSnapshot, fetchSetupFiles, fetchWorkflows, type RepoRawData, type RepoSnapshot } from "@/lib/github";
import { outsiderStats } from "./outsiders";
import { filesNamedIn } from "./issue-files";
import { mentionedNumbers, mergedSinceOpened } from "./mentioned-prs";
import { monorepoPackages } from "./packages";
import { detectPrBots } from "./pr-bots";
import { setupSteps } from "./setup";
import { ISSUE_CAP, selectIssues, type SelectedIssue, type SelectionReport } from "./select";

/** Keeps the request to GitHub small in repos whose issues mention many others. */
const MAX_MENTIONS_CHECKED = 150;

export interface PreparedRepo {
  raw: RepoRawData & { issues: SelectedIssue[] };
  selection: SelectionReport;
}

/** Turns a GitHub snapshot into the data one analysis works from. Pure, so evals can replay snapshots. */
export function prepareRepo(snapshot: RepoSnapshot): PreparedRepo {
  const packages = monorepoPackages(snapshot.directoryTree);
  const { issues, report } = selectIssues(
    snapshot.candidates,
    snapshot.beginnerLabels,
    packages,
    ISSUE_CAP,
    Date.parse(snapshot.fetchedAt),
  );
  return {
    raw: {
      meta: snapshot.meta,
      languages: snapshot.languages,
      issues,
      prs: snapshot.mergedPrs,
      contributing: snapshot.docs.contributing?.text ?? null,
      readme: snapshot.docs.readme?.text ?? null,
      directoryTree: snapshot.directoryTree,
      maintainers: snapshot.maintainers,
      docs: snapshot.docs,
      fetchedAt: snapshot.fetchedAt,
    },
    selection: report,
  };
}

export async function fetchAllRepoData(
  owner: string,
  repo: string,
  userToken?: string,
  onOverview?: (overview: Pick<RepoSnapshot, "meta" | "languages">) => void,
): Promise<PreparedRepo> {
  const gh = await githubClient(userToken);
  // These are extras: the analysis still works without them, and the page says they're missing.
  const optional = <T>(what: string, data: Promise<T>): Promise<T | null> =>
    data.catch((e) => {
      console.log(`[fetchAllRepoData] ${owner}/${repo}: no ${what}: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
      return null;
    });
  const [snapshot, workflows, outsiderPrs, setupFiles] = await Promise.all([
    fetchRepoSnapshot(gh, owner, repo, { onOverview }),
    optional("workflows", fetchWorkflows(gh, owner, repo)),
    optional("outsider PRs", fetchOutsiderPrs(gh, owner, repo)),
    optional("setup files", fetchSetupFiles(gh, owner, repo)),
  ]);
  const mentions = new Map(
    snapshot.candidates.map((i) => [i.number, mentionedNumbers(i, `${snapshot.meta.owner}/${snapshot.meta.repo}`)]),
  );
  const toCheck = [...new Set([...mentions.values()].flat())].slice(0, MAX_MENTIONS_CHECKED);
  const mergedAt = await optional("mentioned PRs", fetchMergedAt(gh, owner, repo, toCheck));
  if (mergedAt) for (const i of snapshot.candidates) i.mergedPrs = mergedSinceOpened(i, mentions.get(i.number)!, mergedAt);
  const prepared = prepareRepo(snapshot);
  const { meta, issues } = prepared.raw;
  const named = new Map(issues.map((i) => [i.number, filesNamedIn(i, `${meta.owner}/${meta.repo}`)]));
  const real = await optional("issue files", existingFiles(gh, owner, repo, [...new Set([...named.values()].flat())]));
  if (real) for (const issue of issues) issue.files = named.get(issue.number)!.filter((f) => real.has(f));
  prepared.raw.prBots = workflows && detectPrBots(workflows);
  prepared.raw.outsiders = outsiderPrs && outsiderStats(outsiderPrs, Date.parse(snapshot.fetchedAt));
  prepared.raw.setup = setupFiles && setupSteps(setupFiles, snapshot.meta.primaryLanguage);
  return prepared;
}
