import type { RepoDocs, RepoMeta } from "@/lib/github";
import { asData, fromData, safeHttpUrl } from "./untrusted";

export type ContributionPolicy =
  | "open"
  | "discuss_first"
  | "assignment_required"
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

export interface RepoRules {
  status: "ok" | "no_sources" | "failed";
  policy: ContributionPolicy;
  policyEvidence: { quote: string; source: RuleSource } | null;
  checklist: ChecklistItem[];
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
  "policy": "open" | "discuss_first" | "assignment_required" | "maintainers_only" | "unknown",
  "policy_quote": "sentence copied word for word from a guide that shows the policy, or \\"\\" when unknown",
  "policy_source": "path attribute of the guide the quote is from",
  "checklist": [ { "item": "short instruction", "quote": "exact supporting text", "source": "path" } ],
  "external_guide_url": "URL if a guide says the real contributing rules are on another page/site, else null",
  "summary": "up to 600 characters: rules that affect how hard it is to contribute"
}
Policy meanings:
  open = outside contributors may open pull requests directly
  discuss_first = open an issue / discussion or get approval before sending a PR
  assignment_required = must be assigned to an issue before working on it
  maintainers_only = pull requests from outside contributors are not accepted
  unknown = the guides do not say
Checklist: at most 10 concrete things to do before opening a PR, for example signed
commits or DCO sign-off, CLA, PR template, tests, changesets, lint, linking an issue,
AI-use disclosure, or "trivial PRs get closed". Every quote must be copied exactly,
at most 300 characters. Do not invent rules that are not in the guides.
`.trim();
}

function norm(s: string): string {
  return fromData(s)
    .toLowerCase()
    .replace(/[*_`>#|\\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function findSource(quote: string, sources: SourceText[], claimed: string): SourceText | null {
  const q = norm(quote);
  if (q.length < 8) return null;
  const ordered = [...sources.filter((s) => s.path === claimed), ...sources.filter((s) => s.path !== claimed)];
  return ordered.find((s) => norm(s.text).includes(q)) ?? null;
}

const toRuleSource = ({ path, url, truncated, inheritedFrom }: SourceText): RuleSource => ({ path, url, truncated, inheritedFrom });

export interface RawRules {
  policy?: string;
  policy_quote?: string;
  policy_source?: string;
  checklist?: Array<{ item?: string; quote?: string; source?: string }>;
  external_guide_url?: string | null;
  summary?: string;
}

/** Keeps only claims whose quotes really appear in the named sources. */
export function verifyRules(parsed: RawRules, sources: SourceText[], docs: RepoDocs | undefined): RepoRules {
  let dropped = 0;
  const allowed: ContributionPolicy[] = ["open", "discuss_first", "assignment_required", "maintainers_only"];

  let policy: ContributionPolicy = "unknown";
  let policyEvidence: RepoRules["policyEvidence"] = null;
  if (allowed.includes(parsed.policy as ContributionPolicy)) {
    const src = parsed.policy_quote ? findSource(parsed.policy_quote, sources, parsed.policy_source ?? "") : null;
    if (src) {
      policy = parsed.policy as ContributionPolicy;
      policyEvidence = { quote: fromData(parsed.policy_quote!).trim(), source: toRuleSource(src) };
    } else {
      dropped++;
    }
  }

  const checklist: ChecklistItem[] = [];
  const byPath = (p: string | undefined) => sources.find((s) => s.path === p);
  if (docs?.prTemplate && byPath(docs.prTemplate.path)) {
    checklist.push({ item: "Fill in the pull request template", quote: null, source: toRuleSource(byPath(docs.prTemplate.path)!) });
  }
  if (docs?.aiPolicy && byPath(docs.aiPolicy.path)) {
    checklist.push({ item: "Read the AI policy before using AI tools", quote: null, source: toRuleSource(byPath(docs.aiPolicy.path)!) });
  }
  for (const c of (parsed.checklist ?? []).slice(0, 10)) {
    if (!c.item || !c.quote) { dropped++; continue; }
    const src = findSource(c.quote, sources, c.source ?? "");
    if (!src) { dropped++; continue; }
    checklist.push({ item: fromData(c.item).slice(0, 160), quote: fromData(c.quote).trim().slice(0, 300), source: toRuleSource(src) });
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
    checklist,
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
    externalGuideUrl: null,
    summary: "",
    sources: sources.map(toRuleSource),
    droppedUnverified: 0,
    error,
  };
}
