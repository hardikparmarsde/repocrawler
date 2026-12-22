import type { IssueLite, LanguageStat, RepoMeta, RepoRawData } from "@/lib/github";
import type { NonTaskKind } from "./issue-kind";
import type { SelectedIssue, SelectionReport } from "./select";
import type { MergeTimes } from "./merge-time";
import type { RepoRules } from "./rules";

export interface UserProfile {
  skills: Array<{ skill: string; level: 1 | 2 | 3 | 4 | 5; isLanguage: boolean }>;
}

export interface IssueScore {
  issueNumber: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  estimatedHours: number;
  skillTags: string[];
  rationale: string;
  /** The AI says this isn't work someone can pick up, like a thank-you note or a link elsewhere. */
  notATask?: boolean;
  /** Missing on analyses made before failed scores were tracked. */
  status?: "ok" | "failed";
  error?: string;
}

export interface MatchedIssue {
  issue: SelectedIssue | IssueLite;
  score: IssueScore;
  matchScore: number; // 0..1
  rank: number;
  stale?: boolean;
  needsDetail?: boolean;
  nonTask?: NonTaskKind | null;
  /** Label saying the project isn't ready for a PR on this issue. */
  blockedBy?: string | null;
  /** Label the guide requires before a PR, when the issue doesn't have it. */
  missingLabel?: string | null;
  /** Days since a person was last active (on older analyses, since any update). */
  ageDays?: number;
  packageMismatch?: boolean;
}

export interface CodebaseMapEntry {
  path: string;
  purpose: string; // 1-sentence description
  difficulty: "beginner" | "intermediate" | "advanced";
}

export interface Conventions {
  prTitleFormat: string;
  commitStyle: string;
  testsRequired: string;
  /** LLM guess on older analyses; newer ones use `mergeTimes` instead. */
  avgMergeTime?: {
    docs: string;
    bugfix: string;
    feature: string;
  };
  localDevCommand: string;
}

export type LlmProvider = "gemini" | "groq" | "anthropic";

export interface SynthesisResult {
  summary: string;
  codebaseMap: CodebaseMapEntry[];
  conventions: Conventions;
  myPick: {
    issueNumber: number;
    justification: string;
  } | null;
  /** Fractional cents; rounded only when stored in the integer DB column. */
  totalCostCents: number;
  totalTokensIn: number;
  totalTokensOut: number;
  provider?: LlmProvider;
  /** True when the provider ran on a free tier, so the real cost is $0. */
  freeTier?: boolean;
  /** False when the cost could not be computed (paid Gemini without configured prices). */
  costTracked?: boolean;
}

export interface FinalAnalysis {
  raw: RepoRawData;
  synthesis: SynthesisResult;
  matched: MatchedIssue[];
  version: string;
  selection?: SelectionReport;
  failedScores?: Array<{ issue: SelectedIssue; error: string }>;
  rules?: RepoRules;
  mergeTimes?: MergeTimes;
}

export interface LlmUsage {
  costCents: number;
  tokensIn: number;
  tokensOut: number;
}

/** Results of the finished steps of a run, so the page can show them early and a retry can reuse them. */
export interface Checkpoint {
  overview: { meta: RepoMeta; languages: LanguageStat[] };
  repo: { raw: RepoRawData & { issues: SelectedIssue[] }; selection: SelectionReport };
  rules: { rules: RepoRules; usage: LlmUsage };
  scores: Array<{ score: IssueScore } & LlmUsage>;
  matched: MatchedIssue[];
}

export const PROMPT_VERSION = "v2-2026-12-17";
