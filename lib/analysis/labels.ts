import type { IssueLite } from "@/lib/github";

/** Labels that say maintainers haven't decided, or won't take a change yet. */
const NOT_READY_NAMES = [
  // "needs-design", "Needs Decision", "need reproduction"; not "needs tests", which is work to do.
  /\bneeds?\s+(?!(an?\s+)?(tests?|docs?|documentation|pr|pull request|help|contributors?|owner|champion)\b)/i,
  /\bmore info(rmation)?\b/i,
  /\btriage\b/i,
  /\b(blocked|on hold|waiting)\b/i,
  /\b(wontfix|won't fix|duplicate|invalid)\b/i,
  /\bto be discussed\b|(^|:\s*)(discuss|discussion|rfc)$/i,
];

/** A label's own description can refuse PRs: cli's "core" does, while ruff's "core" is just an area. */
const REFUSES_PRS = /\bnot\b[^.]{0,25}\baccept\w*\s+(any\s+)?(outside\s+|external\s+)?(prs?|pull requests?|contributions?)\b/i;

/** The label that means a PR for this issue would likely be turned away now, or null. */
export function blockingLabel(issue: Pick<IssueLite, "labels" | "labelDescriptions">): string | null {
  return (
    issue.labels.find((name) => {
      const words = name.replace(/[_-]+/g, " ").trim();
      return REFUSES_PRS.test(issue.labelDescriptions?.[name] ?? "") || NOT_READY_NAMES.some((re) => re.test(words));
    }) ?? null
  );
}

export function hasLabel(issue: Pick<IssueLite, "labels">, label: string): boolean {
  const key = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, " ").trim();
  // Guides write "help wanted" for labels such as "type: help-wanted".
  return issue.labels.some((l) => key(l) === key(label) || key(l).endsWith(`: ${key(label)}`));
}
