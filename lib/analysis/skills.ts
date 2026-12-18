const ALIASES: Record<string, string> = {
  js: "javascript",
  ecmascript: "javascript",
  ts: "typescript",
  golang: "go",
  py: "python",
  python3: "python",
  postgres: "postgresql",
  psql: "postgresql",
  pg: "postgresql",
  k8s: "kubernetes",
  tailwind: "tailwindcss",
  "c#": "csharp",
  "c++": "cpp",
  rb: "ruby",
  rs: "rust",
  sh: "bash",
  shell: "bash",
  css3: "css",
  html5: "html",
};

/**
 * Canonical key for a skill name so that "React.js", "ReactJS" and "react"
 * compare equal, as do "NextJS" / "Next.js" / "next" and "Node.js" / "node".
 */
export function normalizeSkill(name: string): string {
  let key = name.trim().toLowerCase().replace(/[\s._-]+/g, "");
  if (ALIASES[key]) return ALIASES[key];
  if (key.endsWith("js") && key.length > 4) key = key.slice(0, -2);
  return ALIASES[key] ?? key;
}

/** Topics and activities, not a language or tool someone either knows or doesn't. */
const GENERAL_TOPICS = new Set(
  [
    "Accessibility", "API", "API Design", "Architecture", "Async", "Async Programming", "Backend", "Caching",
    "CI/CD", "CLI", "Code Generation", "Code Quality", "Component Library", "Concurrency", "Database",
    "Databases", "Database Drivers", "Debugging", "Design Systems", "Documentation", "Error Handling",
    "Frontend", "Full Stack", "Generics", "Internationalization", "Linting", "Memory Profiling", "Monorepo",
    "Network Programming", "Networking", "Open Source", "ORM", "Performance", "Performance Optimization",
    "Performance Profiling", "Refactoring", "Security", "Streams", "Technical Writing", "Testing",
    "Type Inference", "Type System", "UI", "UI Design", "Unit Testing", "UX", "Web Development",
  ].map(normalizeSkill),
);

/** True for tags like "Testing" or "ORM", which say what an issue is about rather than what it requires. */
export function isGeneralTopic(tag: string): boolean {
  return GENERAL_TOPICS.has(normalizeSkill(tag));
}

/**
 * Normalised names that mean the project itself, such as "drizzle-orm", "Drizzle" and
 * "drizzle-kit" for drizzle-team/drizzle-orm. Nobody knows these before contributing.
 * A name that is also one of the repo's languages (golang/go) stays a real requirement.
 */
export function projectNames(
  meta: { owner: string; repo: string },
  folders: string[],
  languages: string[],
): Set<string> {
  const brand = meta.repo.toLowerCase().split(/[-_.]/)[0];
  const related = folders
    .map((path) => path.split("/").pop()!)
    .filter((name) => name.toLowerCase().startsWith(`${brand}-`));
  const names = new Set([meta.repo, `${meta.owner}${meta.repo}`, ...related].map(normalizeSkill));
  for (const language of languages) names.delete(normalizeSkill(language));
  return names;
}
