import type { DirectoryEntry, IssueLite } from "@/lib/github";

const FRAMEWORK_TOKENS: Array<[RegExp, string]> = [
  [/(^|[-_])react([-_]|$)/, "React"],
  [/(^|[-_])preact([-_]|$)/, "Preact"],
  [/(^|[-_])svelte(kit)?([-_]|$)/, "Svelte"],
  [/(^|[-_])solid(js|start)?([-_]|$)/, "Solid"],
  [/(^|[-_])vue([-_]|$)/, "Vue"],
  [/(^|[-_])angular([-_]|$)/, "Angular"],
  [/(^|[-_])qwik([-_]|$)/, "Qwik"],
  [/(^|[-_])lit([-_]|$)/, "Lit"],
  [/(^|[-_])ember([-_]|$)/, "Ember"],
];

export function monorepoPackages(tree: DirectoryEntry[]): string[] {
  return tree
    .filter((e) => e.type === "dir" && /^(packages|apps)\/[^/]+$/.test(e.path))
    .map((e) => e.path.split("/")[1]);
}

/** UI framework a package is tied to, judged from its folder name ("svelte-query" → "Svelte"). */
export function packageFramework(pkg: string): string | null {
  const name = pkg.toLowerCase();
  for (const [re, fw] of FRAMEWORK_TOKENS) if (re.test(name)) return fw;
  return null;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Which monorepo package an issue is about, from its labels, a title tag such as
 * "[svelte-query]" / "svelte-query:" / "@scope/svelte-query", or a "packages/x/" path
 * in the body. Returns null when nothing names a package unambiguously.
 */
export function detectPackage(issue: Pick<IssueLite, "title" | "body" | "labels">, packages: string[]): string | null {
  if (packages.length === 0) return null;
  const byLength = [...packages].sort((a, b) => b.length - a.length);
  const hits = new Set<string>();

  for (const pkg of byLength) {
    const p = escapeRe(pkg.toLowerCase());
    const bounded = new RegExp(`(^|[^a-z0-9-])${p}($|[^a-z0-9-])`);
    if (issue.labels.some((l) => bounded.test(l.toLowerCase()))) hits.add(pkg);
  }
  if (hits.size === 1) return [...hits][0];
  if (hits.size > 1) return null;

  const title = issue.title.toLowerCase();
  for (const pkg of byLength) {
    const p = escapeRe(pkg.toLowerCase());
    const tagged = new RegExp(`\\[${p}\\]|\\(${p}\\)|^${p}:|@[a-z0-9-]+/${p}($|[^a-z0-9-])`);
    if (tagged.test(title)) hits.add(pkg);
  }
  if (hits.size === 1) return [...hits][0];
  if (hits.size > 1) return null;

  const body = issue.body.toLowerCase();
  for (const pkg of byLength) {
    const p = escapeRe(pkg.toLowerCase());
    if (new RegExp(`(packages|apps)/${p}/`).test(body)) hits.add(pkg);
  }
  return hits.size === 1 ? [...hits][0] : null;
}
