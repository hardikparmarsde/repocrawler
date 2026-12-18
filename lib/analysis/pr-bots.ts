/** Finds GitHub workflows that close pull requests by themselves. Reads the files only; nothing is run. */

export interface WorkflowFile {
  /** File name inside .github/workflows. */
  name: string;
  text: string;
}

export interface PrBot {
  file: string;
  /** "inactivity": actions/stale closes quiet PRs. "rule": closes PRs that break a project rule. */
  kind: "inactivity" | "rule";
  title: string;
  /** Our sentence for inactivity bots, the workflow's own words for rules; null when it has none. */
  detail: string | null;
}

const unquote = (s: string) => s.trim().replace(/^(["'`])(.*)\1$/, "$2").trim();

/** The top-level `on:` block. */
function triggers(text: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^["']?on["']?\s*:/.test(l));
  if (start === -1) return "";
  const end = lines.findIndex((l, i) => i > start && /^\S/.test(l));
  return lines.slice(start, end === -1 ? undefined : end).join("\n");
}

/** Runs by itself with rights on outsiders' PRs. Plain `pull_request` runs from forks are read-only. */
function canClosePrs(text: string): boolean {
  if (!/\b(pull_request_target|schedule|issue_comment|workflow_run)\b/.test(triggers(text))) return false;
  return !/^\s*permissions\s*:/m.test(text) || /pull-requests\s*:\s*["']?write|write-all/.test(text);
}

function staleBots(file: string, text: string): PrBot[] {
  const out: PrBot[] = [];
  for (const step of text.split(/uses:\s*["']?actions\/stale@/).slice(1)) {
    const option = (key: string) => step.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+?)\\s*(?:\\s#.*)?$`, "m"))?.[1];
    // Defaults documented by actions/stale: 60 days, then 7.
    const stale = Number(unquote(option("days-before-pr-stale") ?? option("days-before-stale") ?? "60"));
    const close = Number(unquote(option("days-before-pr-close") ?? option("days-before-close") ?? "7"));
    if (stale < 0 || close < 0) continue;
    const only = unquote(option("only-pr-labels") ?? option("only-labels") ?? "");
    const which = only ? `PRs labelled “${only}”` : "PRs";
    out.push({
      file,
      kind: "inactivity",
      title: "Closes quiet PRs",
      detail: Number.isFinite(stale) && Number.isFinite(close)
        ? `${which} with no activity for ${days(stale)} are marked stale, then closed ${days(close)} later.`
        : `${which} with no activity for a while are closed.`,
    });
  }
  return out;
}

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

const CLOSE_MESSAGE =
  /\b(PRs?|pull requests?)\b[^.]{0,120}\b(be|been|being|is|was)\s+(automatically\s+|auto-?)?closed\b|\b(automatically|auto-?)\s*closed?\b/i;
const CLOSE_NAME = /\b(auto-?)?clos(e|es|ing)\b.*\b(PRs?|pull requests?)\b/i;
const CLOSE_CODE = /\bgh pr close\b|pulls\.update\([\s\S]{0,400}?state\s*:\s*["']closed["']|close[-_]prs?[-_.\w]*\.(py|js|cjs|mjs|ts|sh)\b|\bAUTOCLOSE\s*:/;

/** Text that is clearly code, not a sentence for people. */
const LOOKS_LIKE_CODE = /[{}=;]|=>|\w+:\s*\[|runs-on|\bsteps:|^(name|run|uses|if|description|types)\s*:/;

/** Sentences a workflow posts as a comment, without the code around them. */
function messages(text: string): string[] {
  return text
    .replace(/\$\{\{?[^}]*\}+/g, "…")
    .replace(/\\`/g, "'")
    .replace(/\\n/g, " ")
    .split(/[`"]|\n\s*\n|\n\s*[\w-]+\s*:(?=\s)/)
    .flatMap((chunk) => chunk.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.replace(/^[\s>|-]+/, "").trim())
    .filter((sentence) => sentence.split(" ").length >= 5 && !LOOKS_LIKE_CODE.test(sentence));
}

/** The workflow's own words on what it closes: step and job names first, then the comment it posts. */
function ruleDetail(text: string): string | null {
  const names = new Map<string, string>();
  const add = (name: string) => {
    const key = name.toLowerCase();
    if (!names.has(key)) names.set(key, name);
  };
  for (const line of text.split("\n")) {
    const name = line.match(/^\s*(?:-\s*)?name\s*:\s*(.+)$/)?.[1];
    if (name && CLOSE_NAME.test(name)) add(unquote(name));
    const job = line.match(/^ {2}(close-[\w-]+)\s*:\s*$/)?.[1];
    if (job) add(job.replace(/-/g, " "));
  }
  const script = text.match(/(close[-_]prs?[-_\w]*)\.(py|js|cjs|mjs|ts|sh)\b/)?.[1];
  if (names.size === 0 && script) add(script.replace(/[-_]+/g, " "));
  if (names.size > 0) return [...names.values()].slice(0, 4).join("; ").slice(0, 300);

  const said = messages(text);
  const sentence = said.find((m) => CLOSE_MESSAGE.test(m)) ?? said.find((m) => /^(this|your) (PR|pull request)\b/i.test(m));
  return sentence?.slice(0, 300) ?? null;
}

export function detectPrBots(files: WorkflowFile[]): PrBot[] {
  return files.flatMap(({ name, text: raw }) => {
    const text = raw
      .replace(/\r\n/g, "\n")
      .split("\n")
      .filter((l) => !/^\s*#/.test(l))
      .join("\n");
    // gh-aw generates upkeep workflows that only close that tool's own PRs.
    if (!canClosePrs(text) || /gh-aw-actions\//.test(text)) return [];
    const stale = staleBots(name, text);
    if (/uses:\s*["']?actions\/stale@/.test(text)) return stale;
    const jobCloses = /\bpull_request_target\b/.test(triggers(text)) && /^ {2}close-[\w-]+\s*:\s*$/m.test(text);
    const nameCloses = text.split("\n").some((l) => /^\s*(-\s*)?name\s*:/.test(l) && CLOSE_NAME.test(l));
    const messageCloses = /\b(PRs?|pull requests?|contributions?)\b/i.test(text) && CLOSE_MESSAGE.test(text.replace(/\s+/g, " "));
    if (!CLOSE_CODE.test(text) && !jobCloses && !nameCloses && !messageCloses) return [];
    const title = text.match(/^name\s*:\s*(.+)$/m)?.[1];
    return [{ file: name, kind: "rule" as const, title: title ? unquote(title).slice(0, 100) : name, detail: ruleDetail(text) }];
  });
}
