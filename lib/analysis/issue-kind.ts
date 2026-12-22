import type { IssueLite } from "@/lib/github";

/** Open issues that are not a piece of work someone can pick up. */
export type NonTaskKind = "question" | "umbrella" | "not_a_task";

const QUESTION_LABEL = /\bquestions?\b/i;
const QUESTION_TITLE = /^\W*(\[\s*(question|q)\s*\]|\(\s*question\s*\)|question\s*:)/i;

const UMBRELLA_LABEL = /\b(umbrella|epic|roadmap|(meta|tracking)[\s-]issue)\b|^(meta|tracking)$/i;
const UMBRELLA_TITLE = /^\W*(\[\s*(umbrella|epic|meta|tracking|roadmap)\s*\]|(umbrella|epic|meta|tracking issue)\s*:|tracking issue\b|(roadmap|dependency dashboard)\W*$)/i;

/** A checklist line that starts with another issue or PR: "- [ ] #12", "- [x] org/repo#12", "- [ ] https://github.com/…/issues/12". */
const LINKED_TASK =
  /^\s*[-*+]\s*\[[ xX]\]\s*(\[[^\]]*\]\(|\[)?(([\w.-]+\/[\w.-]+)?#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(issues|pull)\/\d+)/gm;
const MIN_LINKED_TASKS = 2;

/**
 * Says when an issue is a question or a list of other issues, or null for normal work.
 * Goes by clear signals only (labels, title tags, a checklist of issues). A title that
 * just reads like a question is not enough, as bug reports are often worded that way.
 */
export function nonTaskKind(issue: Pick<IssueLite, "title" | "body" | "labels">): NonTaskKind | null {
  const body = issue.body.replace(/<!--[\s\S]*?-->/g, "");
  if (
    UMBRELLA_TITLE.test(issue.title) ||
    issue.labels.some((l) => UMBRELLA_LABEL.test(l)) ||
    (body.match(LINKED_TASK) ?? []).length >= MIN_LINKED_TASKS
  ) {
    return "umbrella";
  }
  if (QUESTION_TITLE.test(issue.title) || issue.labels.some((l) => QUESTION_LABEL.test(l))) return "question";
  return null;
}
