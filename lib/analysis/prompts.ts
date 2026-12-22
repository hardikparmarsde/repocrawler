import type { IssueLite, RepoRawData } from "@/lib/github";
import type { UserProfile } from "./types";
import type { RepoRules } from "./rules";
import { lowMergeWarning, outsiderFact } from "./outsiders";
import { projectNames } from "./skills";
import type { Verdict } from "./verdict";
import { asData } from "./untrusted";

export function profileSummary(p: UserProfile): string {
  const langs = p.skills.filter((s) => s.isLanguage).map((s) => `${s.skill} (lv${s.level})`);
  const fw = p.skills.filter((s) => !s.isLanguage).map((s) => `${s.skill} (lv${s.level})`);
  return `Languages: ${langs.join(", ") || "none specified"}. Frameworks: ${fw.join(", ") || "none specified"}.`;
}

/** The project's own names, so that they don't count as skills the user lacks. */
export function ownNames(raw: RepoRawData): Set<string> {
  return projectNames(raw.meta, knownFolders(raw), raw.languages.map((l) => l.name));
}

/** Folder paths that exist in the repo: top-level dirs plus one level inside packages/ and apps/. */
export function knownFolders(raw: RepoRawData): string[] {
  return raw.directoryTree.filter((e) => e.type === "dir").map((e) => e.path);
}

// Shared repo context — cached across all per-issue scoring calls.
export function repoContextBlock(raw: RepoRawData, rules: RepoRules | null): string {
  const folders = knownFolders(raw).slice(0, 80).join(", ");
  const rulesText = rules?.summary ? rules.summary : "(no contribution rules found)";
  return `
<repo>
  <name>${raw.meta.owner}/${raw.meta.repo}</name>
  <description>${asData(raw.meta.description ?? "")}</description>
  <stars>${raw.meta.stars}</stars>
  <primary_language>${raw.meta.primaryLanguage ?? "unknown"}</primary_language>
  <languages>${raw.languages.map((l) => `${l.name}:${l.percent}%`).join(", ")}</languages>
  <folders>${asData(folders)}</folders>
  <contribution_rules_summary>${asData(rulesText)}</contribution_rules_summary>
  <readme_excerpt>
${asData((raw.readme ?? "").slice(0, 2000))}
  </readme_excerpt>
</repo>
`.trim();
}

export function scoreIssuePrompt(issue: IssueLite & { packageName?: string | null }): string {
  return `
You are scoring a GitHub issue for difficulty and skill requirements, to help
match contributors with issues that fit their background.

<issue>
  <number>${issue.number}</number>
  <title>${asData(issue.title)}</title>
  <labels>${asData(issue.labels.join(", "))}</labels>
  <package>${asData(issue.packageName ?? "unknown")}</package>
  <body>
${asData(issue.body.slice(0, 3000))}
  </body>
  <comments_count>${issue.commentsCount}</comments_count>
</issue>

Return STRICT JSON only:
{
  "difficulty": 1-5,
  "estimated_hours": number,
  "skill_tags": ["TypeScript", "React", ...],
  "rationale": "one short sentence",
  "is_task": true
}
is_task: false only when the issue asks for no change to the project at all, for example
a thank-you note, an announcement, a link to somewhere else, or a support request.
Bug reports and feature requests are tasks, even vague ones.
skill_tags: languages and frameworks needed. If the issue is about a framework-specific
package (for example a Svelte or Vue adapter), include that framework.
Difficulty rubric:
  1 = typo / one-line docs change
  2 = isolated bug fix with existing test
  3 = feature in a well-trodden area with examples to copy
  4 = cross-module change requiring design judgment
  5 = requires deep architectural knowledge or new subsystem
`.trim();
}

export function synthesizePrompt(
  raw: RepoRawData,
  profile: UserProfile,
  rankedIssueNumbers: number[],
  verdict: Verdict,
): string {
  const status = verdict.canOpenPr
    ? verdict.label
    : `${verdict.label}. Say this first in the summary, and do not suggest opening a pull request.`;
  const fact = outsiderFact(raw.outsiders);
  const odds = !fact
    ? "unknown. Don't guess how likely a pull request is to be merged."
    : lowMergeWarning(raw.outsiders)
      ? `${fact}. The page adds a warning about this after your summary, so don't mention merging or reviews, don't guess reasons, and don't call contributing here quick, easy or a good match overall.`
      : `${fact}.`;
  return `
You are generating a personalized contributor onboarding guide for an engineer
exploring an open-source repository.

User profile: ${profileSummary(profile)}
Contribution status: ${status}
Chances of getting merged: ${odds}

Return STRICT JSON only, matching this exact shape:
{
  "summary": "2-3 sentences specifically for this user, based on their skills. Say where to start, what to avoid, and what makes this repo a good/bad match.",
  "codebase_map": [
    { "path": "src", "purpose": "one sentence", "difficulty": "beginner|intermediate|advanced" }
  ],
  "conventions": {
    "pr_title_format": "e.g. [area] Short description, or \\"not stated\\"",
    "commit_style": "squash | merge | rebase | any | not stated",
    "tests_required": "what the guides say, or \\"not stated\\"",
    "local_dev_command": "command from the README/guide, or \\"see README\\""
  },
  "my_pick_issue_number": <one of [${rankedIssueNumbers.join(", ")}] or null>,
  "my_pick_justification": "one sentence why THIS user should start with THIS issue"
}

codebase_map: 5-8 entries. Every "path" MUST be copied exactly from <folders>; do not
invent paths. Only describe a folder's purpose from its name, the README and the guides;
if unsure, say so briefly.
Conventions: only state what the repo text says; otherwise "not stated".
my_pick_issue_number must be one of the listed issue numbers, or null if none fits.
`.trim();
}
