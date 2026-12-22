import type { RepoDocs, RepoMeta } from "@/lib/github";
import { asData, fromData, safeHttpUrl } from "./untrusted";

export type ContributionPolicy =
  | "open"
  | "discuss_first"
  | "assignment_required"
  | "label_required"
  | "maintainers_only"
  | "unknown";

export interface RuleSource {
  path: string;
  url: string;
  truncated: boolean;
  /** The owner's shared repo this file comes from, when it isn't in the repo itself. */
  inheritedFrom?: string;
}

export interface ChecklistItem {
  item: string;
  /** Verbatim text from the source; null for items we add ourselves from file presence. */
  quote: string | null;
  source: RuleSource;
}

export interface QuotedRule {
  text: string;
  quote: string;
  source: RuleSource;
}

export const CONVENTION_KEYS = ["prTitle", "commits", "tests"] as const;
export type ConventionKey = (typeof CONVENTION_KEYS)[number];
const RAW_CONVENTION_KEYS: Record<ConventionKey, string> = { prTitle: "pr_title", commits: "commits", tests: "tests" };

export interface RepoRules {
  status: "ok" | "no_sources" | "failed";
  policy: ContributionPolicy;
  policyEvidence: { quote: string; source: RuleSource } | null;
  /** Label an issue must have before a PR is accepted; only with the "label_required" policy. */
  requiredLabel?: string | null;
  checklist: ChecklistItem[];
  /** PR title, commit and test rules, each backed by a quote. Missing on older analyses. */
  conventions?: Partial<Record<ConventionKey, QuotedRule>>;
  externalGuideUrl: string | null;
  /** Short plain summary passed to issue scoring instead of the raw guide. */
  summary: string;
  sources: RuleSource[];
  /** LLM claims dropped because their quote was not found in the source. */
  droppedUnverified: number;
  error?: string;
}

export interface SourceText extends RuleSource {
  text: string;
}

export const POLICY_LABELS: Record<ContributionPolicy, string> = {
  open: "Open to pull requests",
  discuss_first: "Discuss before opening a PR",
  assignment_required: "Get assigned before working on an issue",
  label_required: "Only issues with a certain label are open to PRs",
  maintainers_only: "Not accepting outside pull requests",
  unknown: "Contribution policy unknown",
};

/** The README section under a heading that mentions contributing, if any. */
export function readmeContributingSection(readme: string): string | null {
  const lines = readme.split("\n");
  const start = lines.findIndex((l) => /^#{1,6}\s.*contribut/i.test(l));
  if (start === -1) return null;
  const level = lines[start].match(/^#+/)![0].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/);
    if (m && m[1].length <= level) {
      end = i;
      break;
    }
  }
  const section = lines.slice(start, end).join("\n").trim();
  return section.length > 0 ? section.slice(0, 6000) : null;
}

export function ruleSources(docs: RepoDocs | undefined, url: (path: string) => string): SourceText[] {
  if (!docs) return [];
  const out: SourceText[] = [];
  for (const d of [docs.contributing, docs.prTemplate, docs.aiPolicy]) {
    if (!d) continue;
    out.push({ path: d.path, url: d.url ?? url(d.path), truncated: d.truncated, inheritedFrom: d.inheritedFrom, text: d.text });
  }
  const section = docs.readme ? readmeContributingSection(docs.readme.text) : null;
  if (section && docs.readme) {
    out.push({ path: `${docs.readme.path}#contributing`, url: url(docs.readme.path), truncated: false, text: section });
  }
  return out;
}

export function rulesPrompt(meta: RepoMeta, sources: SourceText[]): string {
  const blocks = sources
    .map((s) => `<guide path="${asData(s.path)}">\n${asData(s.text)}\n</guide>`)
    .join("\n\n");
  return `
Repository: ${meta.owner}/${meta.repo}

${blocks}

From the guides above only, return STRICT JSON:
{
  "policy": "open" | "discuss_first" | "assignment_required" | "label_required" | "maintainers_only" | "unknown",
  "policy_quote": "sentence copied word for word from a guide that shows the policy, or \\"\\" when unknown",
  "policy_source": "path attribute of the guide the quote is from",
  "required_label": "the label name when policy is label_required, else null",
  "checklist": [ { "item": "short instruction", "quote": "exact supporting text", "source": "path" } ],
  "conventions": {
    "pr_title": { "text": "short rule", "quote": "exact supporting text", "source": "path" } or null,
    "commits": { ... } or null,
    "tests": { ... } or null
  },
  "external_guide_url": "URL if a guide says the real contributing rules are on another page/site, else null",
  "summary": "up to 600 characters: rules that affect how hard it is to contribute"
}
Policy meanings:
  open = a guide says outside contributors are welcome to open pull requests directly
  discuss_first = open an issue / discussion or get approval before sending a PR
  assignment_required = must be assigned to an issue before working on it
  label_required = pull requests are only accepted for issues that have a certain label
  maintainers_only = pull requests from outside contributors are not accepted
  unknown = the guides do not say. Instructions on how to make a PR are not a policy
Judge by what applies to an ordinary small fix: if PRs are welcome and only large changes or
new features need discussion first, the policy is open, and the discussion goes in the checklist.
The policy_quote must itself state the policy, and name the label for label_required.
Checklist: at most 10 concrete things to do before opening a PR, for example signed
commits or DCO sign-off, CLA, PR template, tests, changesets, lint, linking an issue,
AI-use disclosure, or "trivial PRs get closed". Every quote must be copied exactly,
at most 300 characters. Do not invent rules that are not in the guides.
Conventions: read the whole guide, including sections named "Committing", "Commit messages"
or "Pull requests". pr_title: required PR title format. commits: commit message format, for
example conventional commits ("feat: ...", "fix(scope): ..."), signed commits or DCO sign-off.
tests: what to test or run. Put the format itself in "text". For "quote", copy one sentence that
states the rule, word for word, without "..." (not an example line or a list).
Use null only when no guide says anything about it.
`.trim();
}

function norm(s: string): string {
  return fromData(s)
    .toLowerCase()
    // A markdown link reads as its words: "[commit spec](https://…)" → "commit spec".
    .replace(/\[([^\]]*)\]\([^)\s]*\)/g, "$1")
    .replace(/[*_`>#|\\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The guide that contains the quote. A quote shortened with "..." counts when every piece is there, in order. */
function findSource(quote: string, sources: SourceText[], claimed: string): SourceText | null {
  const parts = quote.split(/\.{3}|…/).map(norm).filter(Boolean);
  if (parts.length === 0 || parts.some((p) => p.length < 8)) return null;
  const ordered = [...sources.filter((s) => s.path === claimed), ...sources.filter((s) => s.path !== claimed)];
  return ordered.find((s) => containsInOrder(norm(s.text), parts)) ?? null;
}

function containsInOrder(text: string, parts: string[]): boolean {
  let from = 0;
  for (const p of parts) {
    const at = text.indexOf(p, from);
    if (at === -1) return false;
    from = at + p.length;
  }
  return true;
}

const NON_LATIN = /[^\u0000-\u024f\u2000-\u206f]{4,}/;

/** Whether a quote says what the policy claims, not just that it exists in the guide. */
export function quoteSupports(policy: ContributionPolicy, quote: string, requiredLabel: string | null): boolean {
  const q = norm(quote);
  if (policy === "label_required") return !!requiredLabel && q.includes(norm(requiredLabel));
  // The word lists below are English; don't throw away a rule because the guide isn't.
  if (NON_LATIN.test(q)) return true;
  const negative = /\b(not|no|never|only|cannot|closed?|without)\b|n['’]t\b/;
  switch (policy) {
    case "open":
      return (
        /\b(welcome|feel free|happy to|glad|encourage|appreciate|love|grateful|anyone|everyone|open to|accept)/.test(q) &&
        !/\b(not|no longer|never|cannot)\b[^.]{0,30}\b(accept|welcome|open)|n['’]t accept/.test(q)
      );
    case "discuss_first":
      return /\b(discuss|issue|propos|approv|rfc|ask|talk|ticket|consult|reach out|agree)/.test(q);
    case "assignment_required":
      return /\bassign/.test(q);
    case "maintainers_only":
      return negative.test(q) && /\b(pull requests?|prs?|contribut|patch|accept)/.test(q);
    case "unknown":
      return true;
  }
}

const toRuleSource = ({ path, url, truncated, inheritedFrom }: SourceText): RuleSource => ({ path, url, truncated, inheritedFrom });

export interface RawRules {
  policy?: string;
  policy_quote?: string;
  policy_source?: string;
  required_label?: string | null;
  checklist?: Array<{ item?: string; quote?: string; source?: string }>;
  conventions?: Record<string, { text?: string; quote?: string; source?: string } | null | undefined> | null;
  external_guide_url?: string | null;
  summary?: string;
}

/** Keeps only claims whose quotes really appear in the named sources. */
export function verifyRules(parsed: RawRules, sources: SourceText[], docs: RepoDocs | undefined): RepoRules {
  let dropped = 0;
  const allowed: ContributionPolicy[] = ["open", "discuss_first", "assignment_required", "label_required", "maintainers_only"];
  const label = fromData(parsed.required_label ?? "").replace(/[`"']/g, "").trim().slice(0, 60) || null;

  let policy: ContributionPolicy = "unknown";
  let policyEvidence: RepoRules["policyEvidence"] = null;
  if (allowed.includes(parsed.policy as ContributionPolicy)) {
    const src = parsed.policy_quote ? findSource(parsed.policy_quote, sources, parsed.policy_source ?? "") : null;
    if (src && quoteSupports(parsed.policy as ContributionPolicy, parsed.policy_quote!, label)) {
      policy = parsed.policy as ContributionPolicy;
      policyEvidence = { quote: fromData(parsed.policy_quote!).trim(), source: toRuleSource(src) };
    } else {
      dropped++;
    }
  }

  const checklist: ChecklistItem[] = [];
  const byPath = (p: string | undefined) => sources.find((s) => s.path === p);
  if (docs?.aiPolicy && byPath(docs.aiPolicy.path)) {
    checklist.push({ item: "Read the AI policy before using AI tools", quote: null, source: toRuleSource(byPath(docs.aiPolicy.path)!) });
  }
  for (const c of (parsed.checklist ?? []).slice(0, 10)) {
    if (!c.item || !c.quote) { dropped++; continue; }
    const src = findSource(c.quote, sources, c.source ?? "");
    if (!src) { dropped++; continue; }
    checklist.push({ item: fromData(c.item).slice(0, 160), quote: fromData(c.quote).trim().slice(0, 300), source: toRuleSource(src) });
  }
  // You fill in the template when you open the PR, so it comes last.
  if (docs?.prTemplate && byPath(docs.prTemplate.path)) {
    checklist.push({ item: "Fill in the pull request template", quote: null, source: toRuleSource(byPath(docs.prTemplate.path)!) });
  }

  const conventions: Partial<Record<ConventionKey, QuotedRule>> = {};
  for (const key of CONVENTION_KEYS) {
    const c = parsed.conventions?.[RAW_CONVENTION_KEYS[key]];
    if (!c) continue;
    if (!c.text || !c.quote) { dropped++; continue; }
    const src = findSource(c.quote, sources, c.source ?? "");
    if (!src) { dropped++; continue; }
    conventions[key] = { text: fromData(c.text).slice(0, 200), quote: fromData(c.quote).trim().slice(0, 300), source: toRuleSource(src) };
  }

  let externalGuideUrl = safeHttpUrl(parsed.external_guide_url);
  if (externalGuideUrl && !sources.some((s) => s.text.includes(parsed.external_guide_url!.trim()))) {
    externalGuideUrl = null;
    dropped++;
  }

  return {
    status: "ok",
    policy,
    policyEvidence,
    requiredLabel: policy === "label_required" ? label : null,
    checklist,
    conventions,
    externalGuideUrl,
    summary: fromData(parsed.summary ?? "").slice(0, 600),
    sources: sources.map(toRuleSource),
    droppedUnverified: dropped,
  };
}

export function emptyRules(status: "no_sources" | "failed", sources: SourceText[], error?: string): RepoRules {
  return {
    status,
    policy: "unknown",
    policyEvidence: null,
    checklist: [],
    conventions: {},
    externalGuideUrl: null,
    summary: "",
    sources: sources.map(toRuleSource),
    droppedUnverified: 0,
    error,
  };
}
