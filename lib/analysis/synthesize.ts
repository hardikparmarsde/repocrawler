import { SCORE_SCHEMA, SYNTHESIS_SCHEMA, RULES_SCHEMA } from "@/lib/gemini";
import { blobUrl, type IssueLite, type RepoRawData } from "@/lib/github";
import { generateJson, isCostTracked, isFreeTier, parseJsonObject } from "@/lib/llm";
import { knownFolders, repoContextBlock, scoreIssuePrompt, synthesizePrompt } from "./prompts";
import { emptyRules, ruleSources, rulesPrompt, verifyRules, type RawRules, type RepoRules } from "./rules";
import { UNTRUSTED_NOTICE } from "./untrusted";
import { isReadyToStart } from "./match";
import { lowMergeWarning } from "./outsiders";
import { contributionVerdict } from "./verdict";
import { validateCodebaseMap } from "./codebase-map";
import type { CodebaseMapEntry, Conventions, IssueScore, LlmUsage, MatchedIssue, SynthesisResult, UserProfile } from "./types";

// ─── Contribution rules ────────────────────────────────────────────────────

export async function extractRules(raw: RepoRawData, deadline?: number): Promise<{ rules: RepoRules; usage: LlmUsage }> {
  const sources = ruleSources(raw.docs, (path) => blobUrl(raw.meta, path));
  const none: LlmUsage = { costCents: 0, tokensIn: 0, tokensOut: 0 };
  if (sources.length === 0) return { rules: emptyRules("no_sources", sources), usage: none };
  try {
    const resp = await generateJson({
      role: "synthesizer",
      system: `You extract contribution rules from a repository's guides. Quote text exactly. ${UNTRUSTED_NOTICE}`,
      context: "",
      prompt: rulesPrompt(raw.meta, sources),
      geminiSchema: RULES_SCHEMA,
      maxTokens: 2000,
      temperature: 0,
      deadline,
    });
    const rules = verifyRules(parseJsonObject<RawRules>(resp.text), sources, raw.docs);
    return { rules, usage: resp };
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : String(e);
    return { rules: emptyRules("failed", sources, msg), usage: none };
  }
}

// ─── Issue scoring ─────────────────────────────────────────────────────────

/** Throws when the model fails or returns something unusable; callers record it as a failed score. */
export async function scoreIssue(
  raw: RepoRawData,
  issue: IssueLite & { packageName?: string | null },
  rules: RepoRules | null,
  deadline?: number,
): Promise<{ score: IssueScore } & LlmUsage> {
  const resp = await generateJson({
    role: "scorer",
    system: `You are an expert OSS contributor evaluator. Score GitHub issues precisely by difficulty and required skills. ${UNTRUSTED_NOTICE}`,
    context: repoContextBlock(raw, rules),
    prompt: scoreIssuePrompt(issue),
    geminiSchema: SCORE_SCHEMA,
    maxTokens: 400,
    temperature: 0.2,
    deadline,
  });
  const parsed = parseJsonObject<{
    difficulty: number;
    estimated_hours: number;
    skill_tags: string[];
    rationale: string;
    is_task?: boolean;
  }>(resp.text);
  return { score: toIssueScore(issue.number, parsed), ...resp };
}

export function toIssueScore(
  issueNumber: number,
  parsed: { difficulty: number; estimated_hours: number; skill_tags: string[]; rationale: string; is_task?: boolean },
): IssueScore {
  const difficulty = Math.round(Number(parsed.difficulty));
  if (!Number.isFinite(difficulty)) throw new Error("model returned no difficulty");
  const hours = Number(parsed.estimated_hours);
  return {
    issueNumber,
    difficulty: Math.max(1, Math.min(5, difficulty)) as IssueScore["difficulty"],
    estimatedHours: Number.isFinite(hours) && hours > 0 ? hours : 2,
    skillTags: Array.isArray(parsed.skill_tags) ? parsed.skill_tags.map(String).slice(0, 8) : [],
    rationale: String(parsed.rationale ?? "").slice(0, 240),
    ...(parsed.is_task === false ? { notATask: true } : {}),
    status: "ok",
  };
}

// ─── Final synthesis ───────────────────────────────────────────────────────

/** The three rules come from the guide step, which reads the guides and quotes them; the summary step only sees a short summary. */
export function normalizeConventions(raw: unknown, rules?: RepoRules | null): Conventions {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (v: unknown, fallback: string) => (v == null || v === "" ? fallback : String(v).slice(0, 200));
  const quoted = rules?.conventions;
  if (quoted) {
    return {
      prTitleFormat: quoted.prTitle?.text ?? "not stated",
      commitStyle: quoted.commits?.text ?? "not stated",
      testsRequired: quoted.tests?.text ?? "not stated",
      localDevCommand: s(c.local_dev_command, "see README"),
    };
  }
  return {
    prTitleFormat: s(c.pr_title_format, "not stated"),
    commitStyle: s(c.commit_style, "not stated"),
    testsRequired: s(c.tests_required, "not stated"),
    localDevCommand: s(c.local_dev_command, "see README"),
  };
}

export async function synthesizeAll(
  raw: RepoRawData,
  profile: UserProfile,
  matched: MatchedIssue[],
  rules: RepoRules | null,
  deadline?: number,
): Promise<SynthesisResult> {
  const verdict = contributionVerdict(raw.meta, rules);
  const ranked = matched.slice(0, 8);
  // Suggest an issue that needs asking about first only when there is nothing better.
  const active = ranked.filter(isReadyToStart);
  const pickable = (active.length > 0 ? active : ranked).map((m) => m.issue.number);
  const scoredContext = ranked
    .map(
      (m) =>
        `  #${m.issue.number} — match ${Math.round(m.matchScore * 100)}%, difficulty ${m.score.difficulty}, ${m.score.estimatedHours}h, tags: ${m.score.skillTags.join(", ")}`,
    )
    .join("\n");

  const resp = await generateJson({
    role: "synthesizer",
    system: `You are a senior engineer helping a specific contributor get oriented in an open-source project. Be concrete, honest about difficulty, personalize to the user's profile. ${UNTRUSTED_NOTICE}`,
    context: repoContextBlock(raw, rules),
    prompt: `${synthesizePrompt(raw, profile, pickable, verdict)}\n\n<scored_issues>\n${scoredContext || "  (none)"}\n</scored_issues>`,
    geminiSchema: SYNTHESIS_SCHEMA,
    maxTokens: 2000,
    temperature: 0.3,
    deadline,
  });
  const parsed = parseJsonObject<{
    summary?: string;
    codebase_map?: CodebaseMapEntry[];
    conventions?: unknown;
    my_pick_issue_number?: number | null;
    my_pick_justification?: string;
  }>(resp.text);

  const pick = parsed.my_pick_issue_number;
  const myPick =
    verdict.canOpenPr && pick != null && pickable.includes(pick)
      ? { issueNumber: pick, justification: String(parsed.my_pick_justification ?? "").slice(0, 300) }
      : null;

  // When nobody outside can open a PR, the verdict already says so.
  const warning = verdict.canOpenPr ? lowMergeWarning(raw.outsiders) : null;
  const summary = String(parsed.summary ?? "Analysis incomplete.").slice(0, 1200);

  return {
    summary: warning ? `${summary} ${warning}` : summary,
    codebaseMap: validateCodebaseMap(parsed.codebase_map ?? [], knownFolders(raw)),
    conventions: normalizeConventions(parsed.conventions, rules),
    myPick,
    totalCostCents: resp.costCents,
    totalTokensIn: resp.tokensIn,
    totalTokensOut: resp.tokensOut,
    provider: resp.provider,
    freeTier: isFreeTier(),
    costTracked: isCostTracked(),
  };
}
