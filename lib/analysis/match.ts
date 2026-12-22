import type { IssueScore, MatchedIssue, UserProfile } from "./types";
import type { SelectedIssue } from "./select";
import { isStale, quietDays } from "./activity";
import { hasLabel } from "./labels";
import { isGeneralTopic, normalizeSkill } from "./skills";

const STALE_FACTOR = 0.5;
const PACKAGE_MISMATCH_FACTOR = 0.3;

export interface RepoContext {
  /** Normalised names of the project itself, from ownNames(). */
  ownNames: ReadonlySet<string>;
  /** Label an issue must have before a PR is accepted, from the repo's guide. */
  requiredLabel?: string | null;
}

/**
 * Match scoring = (skill_match × 0.6) + (approachability × 0.4)
 *
 *   skill_match ∈ [0,1]
 *     - For each skill tag on an issue, look up the user's level/5 (names normalised,
 *       so "React.js" matches "React"). Languages weighted 1.25×, frameworks 0.9×.
 *     - Tags that aren't a requirement are skipped, unless the user lists them as a skill:
 *       general topics ("Testing") and the project's own name.
 *     - Average across the remaining tags. No tags: neutral 0.3.
 *     - Issue in a monorepo package for a framework the user doesn't know: ×0.3.
 *
 *   approachability ∈ [0,1]
 *     - diffFactor = (6 - difficulty) / 5
 *     - commentPenalty up to -30% at 20+ comments
 *     - ≤2h estimate: +10%
 *     - stale: ×0.5
 *
 * Stale issues always rank below active ones, then issues with hardly any description,
 * then issues not ready for a PR (by label), then questions, umbrella issues and
 * posts that ask for no change (by the AI),
 * then issues whose PR seems to be merged already, whatever their score.
 *
 * Issues whose scoring failed are left out; the caller shows them separately.
 */
export function matchIssues(
  issues: SelectedIssue[],
  scores: IssueScore[],
  profile: UserProfile,
  { ownNames, requiredLabel }: RepoContext,
  now: number = Date.now(),
): MatchedIssue[] {
  const scoreByNumber = new Map(scores.map((s) => [s.issueNumber, s]));
  const userSkills = new Map<string, { level: number; isLanguage: boolean }>();
  for (const s of profile.skills) {
    userSkills.set(normalizeSkill(s.skill), { level: s.level, isLanguage: s.isLanguage });
  }

  return issues
    .map((issue): MatchedIssue | null => {
      const score = scoreByNumber.get(issue.number);
      if (!score || score.status === "failed") return null;

      const factors = score.skillTags.flatMap((t) => {
        const key = normalizeSkill(t);
        const info = userSkills.get(key);
        if (info) return [Math.min(1, (info.level / 5) * (info.isLanguage ? 1.25 : 0.9))];
        return isGeneralTopic(t) || ownNames.has(key) ? [] : [0];
      });
      let skillMatch = factors.length === 0 ? 0.3 : factors.reduce((a, b) => a + b, 0) / factors.length;

      const packageMismatch =
        !!issue.packageFramework && !userSkills.has(normalizeSkill(issue.packageFramework));
      if (packageMismatch) skillMatch *= PACKAGE_MISMATCH_FACTOR;

      const ageDays = quietDays(issue, now);
      const stale = isStale(issue, now);

      const diffFactor = (6 - score.difficulty) / 5;
      const commentPenalty = Math.min(1, issue.commentsCount / 20);
      const timeBoost = score.estimatedHours <= 2 ? 1.1 : 1.0;
      const approachability =
        Math.min(1, diffFactor * (1 - 0.3 * commentPenalty) * timeBoost) * (stale ? STALE_FACTOR : 1);

      const matchScore = skillMatch * 0.6 + approachability * 0.4;
      return {
        issue,
        score,
        matchScore,
        rank: 0,
        stale,
        needsDetail: issue.needsDetail,
        nonTask: issue.nonTask ?? (score.notATask ? "not_a_task" : null),
        blockedBy: issue.blockedBy,
        missingLabel: requiredLabel && !hasLabel(issue, requiredLabel) ? requiredLabel : null,
        ageDays,
        packageMismatch,
      };
    })
    .filter((m): m is MatchedIssue => m !== null)
    .sort((a, b) => listGroup(a) - listGroup(b) || b.matchScore - a.matchScore)
    .map((m, i) => ({ ...m, rank: i + 1 }));
}

/** True when nothing suggests waiting or asking first: such issues are listed first. */
export function isReadyToStart(m: MatchedIssue): boolean {
  return listGroup(m) === 0;
}

function listGroup(m: MatchedIssue): number {
  if (m.issue.mergedPrs?.length) return 5;
  if (m.nonTask) return 4;
  if (m.blockedBy || m.missingLabel) return 3;
  return m.needsDetail ? 2 : m.stale ? 1 : 0;
}
