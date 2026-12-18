import { takenReason, TAKEN_TEXT, type IssueNow } from "./still-free";

export interface SavedIssueStatus {
  /** free: nobody has it. mine: your own tracked PR is the only open one. taken: look before you work on it. */
  kind: "free" | "mine" | "taken";
  text: string;
}

const list = (numbers: number[]) => numbers.map((n) => `#${n}`).join(", ");

/** What to tell someone about an issue they saved. `ownPrs` are the PRs they track in the same repo. */
export function savedIssueStatus(now: IssueNow, ownPrs: ReadonlySet<number>): SavedIssueStatus {
  const reason = takenReason(now);
  if (!now || reason === "closed" || reason === "locked") {
    return { kind: "taken", text: `This issue is ${TAKEN_TEXT[reason ?? "gone"]}` };
  }

  const prs = now.linkedOpenPrs ?? [];
  const others = prs.filter((n) => !ownPrs.has(n));
  const mine = prs.filter((n) => ownPrs.has(n));
  const assignees = now.assignees ?? [];

  // Both can be true, and an open PR is the stronger sign that someone is working on it.
  const notes: string[] = [];
  if (others.length > 0) notes.push(`${mine.length > 0 ? "Another open PR" : "Open PR"} for this issue: ${list(others)}`);
  // Named, because the assignee may be the person reading this.
  if (assignees.length > 0) notes.push(`Assigned to ${assignees.join(", ")}`);
  if (others.length > 0 || (assignees.length > 0 && mine.length === 0)) return { kind: "taken", text: notes.join(" · ") };

  if (mine.length > 0) return { kind: "mine", text: `Your PR ${list(mine)} is open` };
  return { kind: "free", text: "Still open, with no assignee or linked PR found" };
}

/** Groups rows by repo, keeping their order, so each repo needs one GitHub request. */
export function groupByRepo<T extends { owner: string; repo: string }>(rows: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = `${row.owner}/${row.repo}`.toLowerCase();
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}
