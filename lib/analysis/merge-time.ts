import type { PrLite } from "@/lib/github";

export const MIN_PRS_FOR_MEDIAN = 5;

export type PrCategory = "docs" | "bugfix" | "feature";

export interface MergeTimeStat {
  /** Median hours from PR opened to merged; null when fewer than MIN_PRS_FOR_MEDIAN PRs. */
  medianHours: number | null;
  sampleSize: number;
}

export interface MergeTimes {
  overall: MergeTimeStat;
  docs: MergeTimeStat;
  bugfix: MergeTimeStat;
  feature: MergeTimeStat;
}

export function categorizePr(pr: Pick<PrLite, "title" | "labels">): PrCategory | null {
  const labels = pr.labels.map((l) => l.toLowerCase());
  const title = pr.title.toLowerCase();
  if (labels.some((l) => /doc/.test(l)) || /^docs?(\(.+\))?!?:|^\[docs?\]/.test(title)) return "docs";
  if (labels.some((l) => /\bbug|\bfix/.test(l)) || /^fix(\(.+\))?!?:|^\[fix\]|^bugfix/.test(title)) return "bugfix";
  if (labels.some((l) => /feature|enhancement/.test(l)) || /^feat(\(.+\))?!?:|^\[feat/.test(title)) return "feature";
  return null;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function stat(hours: number[]): MergeTimeStat {
  return {
    medianHours: hours.length >= MIN_PRS_FOR_MEDIAN ? median(hours) : null,
    sampleSize: hours.length,
  };
}

/** Median open→merge time from real merged PRs, ignoring PRs opened by bots. */
export function computeMergeTimes(prs: PrLite[]): MergeTimes {
  const buckets: Record<"overall" | PrCategory, number[]> = { overall: [], docs: [], bugfix: [], feature: [] };
  for (const pr of prs) {
    if (!pr.mergedAt || pr.authorIsBot) continue;
    const hours = (Date.parse(pr.mergedAt) - Date.parse(pr.createdAt)) / 3_600_000;
    if (!Number.isFinite(hours) || hours < 0) continue;
    buckets.overall.push(hours);
    const cat = categorizePr(pr);
    if (cat) buckets[cat].push(hours);
  }
  return {
    overall: stat(buckets.overall),
    docs: stat(buckets.docs),
    bugfix: stat(buckets.bugfix),
    feature: stat(buckets.feature),
  };
}

export function formatDuration(hours: number | null): string {
  if (hours === null) return "not enough data";
  if (hours < 1) return "under 1 hour";
  if (hours < 48) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  if (days < 14) return `${Math.round(days)} days`;
  return `${Math.round(days / 7)} weeks`;
}
