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
