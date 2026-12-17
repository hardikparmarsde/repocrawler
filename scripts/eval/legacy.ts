/**
 * Frozen copy of the issue pipeline as it was before fix/issue-matching
 * (commit 8560c18), used only to compute the eval baseline on snapshots.
 * Do not "fix" this file; it must keep behaving like the old app.
 */
import type { DirectoryEntry, IssueLite, RepoSnapshot } from "../../lib/github";
import type { IssueScore, UserProfile } from "../../lib/analysis/types";

export const LEGACY_VERSION = "v1-2026-10-01";

export interface LegacyRaw {
  owner: string;
  repo: string;
  description: string | null;
  stars: number;
  primaryLanguage: string | null;
  languages: Array<{ name: string; percent: number }>;
  directoryTree: DirectoryEntry[];
  contributing: string | null;
  readme: string | null;
  issues: IssueLite[];
}

/** Old fetch.ts: ≤8 "good first issue" + ≤7 "help wanted", most recently updated, deduped. */
export function legacySelect(snapshot: RepoSnapshot, legacyTree: DirectoryEntry[]): LegacyRaw {
  const byUpdated = (a: IssueLite, b: IssueLite) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  const withLabel = (name: string) =>
    snapshot.candidates.filter((i) => i.labels.some((l) => l.toLowerCase() === name)).sort(byUpdated);
  const seen = new Set<number>();
  const issues = [...withLabel("good first issue").slice(0, 8), ...withLabel("help wanted").slice(0, 7)].filter((i) => {
    if (seen.has(i.number)) return false;
    seen.add(i.number);
    return true;
  });
  return {
    owner: snapshot.meta.owner,
    repo: snapshot.meta.repo,
    description: snapshot.meta.description,
    stars: snapshot.meta.stars,
    primaryLanguage: snapshot.meta.primaryLanguage,
    languages: snapshot.languages,
    directoryTree: legacyTree,
    contributing: snapshot.docs.contributing?.path === "CONTRIBUTING.md" ? snapshot.docs.contributing.text.slice(0, 20000) : null,
    readme: snapshot.docs.readme?.path === "README.md" ? snapshot.docs.readme.text.slice(0, 20000) : null,
    issues,
  };
}

export const LEGACY_SYSTEM =
  "You are an expert OSS contributor evaluator. Score GitHub issues precisely by difficulty and required skills.";

export function legacyRepoContextBlock(raw: LegacyRaw): string {
  const topDirs = raw.directoryTree
    .filter((e) => e.type === "dir" && !e.path.includes("/"))
    .map((e) => e.path)
    .slice(0, 30)
    .join(", ");
  return `
<repo>
  <name>${raw.owner}/${raw.repo}</name>
  <description>${raw.description ?? ""}</description>
  <stars>${raw.stars}</stars>
  <primary_language>${raw.primaryLanguage ?? "unknown"}</primary_language>
  <languages>${raw.languages.map((l) => `${l.name}:${l.percent}%`).join(", ")}</languages>
  <top_directories>${topDirs}</top_directories>
  <contributing_md>
${(raw.contributing ?? "(no CONTRIBUTING.md found)").slice(0, 3000)}
  </contributing_md>
  <readme_excerpt>
${(raw.readme ?? "").slice(0, 2000)}
  </readme_excerpt>
</repo>
`.trim();
}

export function legacyScoreIssuePrompt(issue: IssueLite): string {
  return `
You are scoring a GitHub issue for difficulty and skill requirements, to help
match contributors with issues that fit their background.

<issue>
  <number>${issue.number}</number>
  <title>${issue.title}</title>
  <labels>${issue.labels.join(", ")}</labels>
  <body>
${issue.body.slice(0, 2000).slice(0, 1500)}
  </body>
  <comments_count>${issue.commentsCount}</comments_count>
</issue>

Return STRICT JSON only:
{
  "difficulty": 1-5,
  "estimated_hours": number,
  "skill_tags": ["TypeScript", "React", ...],
  "rationale": "one short sentence"
}
Difficulty rubric:
  1 = typo / one-line docs change
  2 = isolated bug fix with existing test
  3 = feature in a well-trodden area with examples to copy
  4 = cross-module change requiring design judgment
  5 = requires deep architectural knowledge or new subsystem
`.trim();
}

/** Old toIssueScore: unparseable output silently became difficulty 3. */
export function legacyParseScore(issueNumber: number, text: string): IssueScore {
  let parsed = { difficulty: 3, estimated_hours: 2, skill_tags: [] as string[], rationale: "unknown" };
  const m = text.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      parsed = JSON.parse(m[0]);
    } catch {
      /* old behaviour: keep the fallback */
    }
  }
  return {
    issueNumber,
    difficulty: Math.max(1, Math.min(5, Math.round(parsed.difficulty))) as IssueScore["difficulty"],
    estimatedHours: Number(parsed.estimated_hours) || 2,
    skillTags: Array.isArray(parsed.skill_tags) ? parsed.skill_tags : [],
    rationale: String(parsed.rationale ?? "").slice(0, 240),
  };
}

/** Old matchIssues: exact lower-case skill comparison, no age or package handling. */
export function legacyMatch(issues: IssueLite[], scores: IssueScore[], profile: UserProfile): number[] {
  const scoreByNumber = new Map(scores.map((s) => [s.issueNumber, s]));
  const userSkillMap = new Map<string, { level: number; isLanguage: boolean }>();
  for (const s of profile.skills) userSkillMap.set(s.skill.toLowerCase(), { level: s.level, isLanguage: s.isLanguage });

  return issues
    .map((issue) => {
      const score = scoreByNumber.get(issue.number);
      if (!score) return null;
      const factors = score.skillTags.map((t) => {
        const info = userSkillMap.get(t.toLowerCase());
        if (!info) return 0;
        return Math.min(1, (info.level / 5) * (info.isLanguage ? 1.25 : 0.9));
      });
      const skillMatch = factors.length === 0 ? 0.3 : factors.reduce((a, b) => a + b, 0) / factors.length;
      const diffFactor = (6 - score.difficulty) / 5;
      const commentPenalty = Math.min(1, issue.commentsCount / 20);
      const timeBoost = score.estimatedHours <= 2 ? 1.1 : 1.0;
      const approachability = Math.min(1, diffFactor * (1 - 0.3 * commentPenalty) * timeBoost);
      return { number: issue.number, matchScore: skillMatch * 0.6 + approachability * 0.4 };
    })
    .filter((m): m is { number: number; matchScore: number } => m !== null)
    .sort((a, b) => b.matchScore - a.matchScore)
    .map((m) => m.number);
}
