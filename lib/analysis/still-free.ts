import type { IssueLite } from "@/lib/github";

export type TakenReason = "closed" | "gone" | "locked" | "assigned" | "linked_pr";

/** An issue as it is on GitHub now; null when it was deleted or moved. */
export type IssueNow = (Pick<IssueLite, "assignees" | "locked" | "linkedOpenPrs"> & { closed: boolean }) | null;

/** Why an issue can no longer be picked up, or null while it still looks free. */
export function takenReason(now: IssueNow): TakenReason | null {
  if (!now) return "gone";
  if (now.closed) return "closed";
  if (now.locked) return "locked";
  if ((now.assignees ?? []).length > 0) return "assigned";
  if ((now.linkedOpenPrs ?? []).length > 0) return "linked_pr";
  return null;
}

export const TAKEN_TEXT: Record<TakenReason, string> = {
  closed: "closed",
  gone: "deleted or moved",
  locked: "locked",
  assigned: "assigned to someone",
  linked_pr: "has an open PR",
};

/** Splits a list by what GitHub says now. Issues we got no answer for stay in the list. */
export function splitByAvailability<T extends { issue: { number: number } }>(
  matched: T[],
  now: ReadonlyMap<number, IssueNow>,
): { free: T[]; taken: Array<{ item: T; reason: TakenReason }> } {
  const free: T[] = [];
  const taken: Array<{ item: T; reason: TakenReason }> = [];
  for (const item of matched) {
    const reason = now.has(item.issue.number) ? takenReason(now.get(item.issue.number)!) : null;
    if (reason) taken.push({ item, reason });
    else free.push(item);
  }
  return { free, taken };
}
