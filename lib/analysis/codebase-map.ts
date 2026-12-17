import type { CodebaseMapEntry } from "./types";

function normalizePath(p: string): string {
  return p.trim().replace(/^\.?\/+/, "").replace(/\/+$/, "");
}

/** Drops map entries whose path is not a real folder, using the repo's own casing. */
export function validateCodebaseMap(entries: CodebaseMapEntry[], folders: string[]): CodebaseMapEntry[] {
  const real = new Map(folders.map((f) => [normalizePath(f).toLowerCase(), normalizePath(f)]));
  const seen = new Set<string>();
  const out: CodebaseMapEntry[] = [];
  for (const e of entries) {
    const path = real.get(normalizePath(String(e.path ?? "")).toLowerCase());
    if (!path || seen.has(path)) continue;
    seen.add(path);
    const difficulty = ["beginner", "intermediate", "advanced"].includes(e.difficulty) ? e.difficulty : "intermediate";
    out.push({ path, purpose: String(e.purpose ?? "").slice(0, 200), difficulty });
  }
  return out.slice(0, 10);
}
