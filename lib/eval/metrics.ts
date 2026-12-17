/** Share of the top `k` results that are in `expected`. Fewer than k results still divide by k, so "no results" scores 0. */
export function precisionAtK(retrieved: number[], expected: number[], k: number): number {
  if (k <= 0) return 0;
  const want = new Set(expected);
  return retrieved.slice(0, k).filter((n) => want.has(n)).length / k;
}

/** Share of `expected` found in the top `k` results. Null when there is nothing expected. */
export function recallAtK(retrieved: number[], expected: number[], k: number): number | null {
  if (expected.length === 0) return null;
  const got = new Set(retrieved.slice(0, k));
  return expected.filter((n) => got.has(n)).length / expected.length;
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export interface RepoMetrics {
  precisionAt3: number;
  recallAt10: number;
}

/** Metrics for one repo, or null when the repo has no picks yet (it is then left out of averages). */
export function scoreRepo(retrieved: number[], expected: number[]): RepoMetrics | null {
  const recall = recallAtK(retrieved, expected, 10);
  if (recall === null) return null;
  return { precisionAt3: precisionAtK(retrieved, expected, 3), recallAt10: recall };
}
