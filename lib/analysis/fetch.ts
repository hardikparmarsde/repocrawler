import { githubClient, fetchRepoSnapshot, type RepoRawData, type RepoSnapshot } from "@/lib/github";
import { monorepoPackages } from "./packages";
import { ISSUE_CAP, selectIssues, type SelectedIssue, type SelectionReport } from "./select";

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

export async function fetchAllRepoData(owner: string, repo: string, userToken?: string): Promise<PreparedRepo> {
  const snapshot = await fetchRepoSnapshot(await githubClient(userToken), owner, repo);
  return prepareRepo(snapshot);
}
