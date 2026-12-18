import type { PrLite, RepoMeta } from "@/lib/github";
import { POLICY_LABELS, type ContributionPolicy, type RepoRules } from "./rules";

const DAY_MS = 24 * 60 * 60 * 1000;

export type VerdictStatus = "archived" | "prs_off" | "collaborators_only" | ContributionPolicy;

export interface Verdict {
  status: VerdictStatus;
  label: string;
  /** What decided it: a GitHub setting always wins over the written guide. */
  basis: "github" | "guide" | "none";
  /** False only when we know an outside contributor cannot open a PR. */
  canOpenPr: boolean;
  /** One plain sentence for verdicts that come from GitHub; the guide's are backed by a quote instead. */
  detail: string | null;
}

/** Can an outside contributor open a pull request here? */
export function contributionVerdict(
  meta: Pick<RepoMeta, "isArchived" | "pullRequestsEnabled" | "pullRequestPolicy">,
  rules: (Pick<RepoRules, "policy" | "requiredLabel"> & Partial<Pick<RepoRules, "status">>) | null | undefined,
): Verdict {
  const blocked = (status: VerdictStatus, label: string, detail: string): Verdict => ({
    status,
    label,
    basis: "github",
    canOpenPr: false,
    detail,
  });
  if (meta.isArchived) {
    return blocked("archived", "Archived: no longer accepting changes", "The owner archived this repo on GitHub, so it is read-only.");
  }
  if (meta.pullRequestsEnabled === false) {
    return blocked("prs_off", "Pull requests are turned off", "The owner turned off pull requests in this repo's GitHub settings.");
  }
  if (meta.pullRequestPolicy === "COLLABORATORS_ONLY") {
    return blocked(
      "collaborators_only",
      "Only collaborators can open pull requests",
      "This repo's GitHub settings block pull requests from outside contributors. Offer help in an issue or discussion instead.",
    );
  }
  const policy = rules?.policy ?? "unknown";
  if (rules?.status === "failed") {
    return {
      status: "unknown",
      label: "We couldn't read this project's rules",
      basis: "none",
      canOpenPr: true,
      detail: "Read the guide yourself before starting: it may limit who can open a pull request.",
    };
  }
  if (policy === "unknown" && meta.pullRequestPolicy === "ALL") {
    return {
      status: "unknown",
      label: "No restriction found, but no clear policy either",
      basis: "none",
      canOpenPr: true,
      detail: "GitHub lets anyone open a pull request here, but we found no written rule on who may. Ask in the issue before starting work.",
    };
  }
  return {
    status: policy,
    label:
      policy === "label_required" && rules?.requiredLabel
        ? `Only issues labelled “${rules.requiredLabel}” are open to PRs`
        : POLICY_LABELS[policy],
    basis: policy === "unknown" ? "none" : "guide",
    canOpenPr: policy !== "maintainers_only",
    detail: null,
  };
}

export interface RecentMerges {
  count: number;
  /** True when every PR we fetched was recent, so the real number may be higher. */
  capped: boolean;
}

/** PRs by people merged in the 30 days before `now`. `fetchLimit` is how many merged PRs were asked for. */
export function recentMerges(prs: PrLite[], now: number, fetchLimit: number): RecentMerges {
  const recent = prs.filter((p) => p.mergedAt && now - Date.parse(p.mergedAt) <= 30 * DAY_MS);
  return { count: recent.filter((p) => !p.authorIsBot).length, capped: recent.length >= fetchLimit };
}
