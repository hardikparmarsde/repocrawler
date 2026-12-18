import type { IssueLite } from "@/lib/github";

const EXTENSIONS = "tsx?|jsx?|mjs|cjs|py|rs|go|rb|java|kt|css|scss|vue|svelte|mdx?|rst|json|ya?ml|toml|sql|sh|c|h|cc|cpp|cs|php";
const PATH = new RegExp(`(?:^|[\\s\`"'(\\[<])((?:\\.?[\\w@.()\\[\\]-]+/)+[\\w@.()\\[\\]-]+\\.(?:${EXTENSIONS}))(?=$|[\\s\`"'):,\\]>#?])`, "gm");
const BLOB_LINK = /github\.com\/([\w.-]+\/[\w.-]+)\/blob\/[^/\s]+\/([^\s#?)"'`<>\]]+)/g;
const MAX_PER_ISSUE = 5;

/**
 * Paths an issue mentions that could be files in its repo. Many are from the reporter's own
 * project or from node_modules, so callers must check which ones exist.
 */
export function filesNamedIn(issue: Pick<IssueLite, "body">, nameWithOwner: string): string[] {
  const found = new Set<string>();
  for (const [, repo, path] of issue.body.matchAll(BLOB_LINK)) {
    if (repo.toLowerCase() === nameWithOwner.toLowerCase()) found.add(path);
  }
  for (const [, path] of issue.body.matchAll(PATH)) {
    // "a/src/x.ts" and "b/src/x.ts" are how git writes the two sides of a diff.
    found.add(path.replace(/^\.\//, "").replace(/^\(/, "").replace(/^[ab]\/(?=.+\/)/, ""));
  }
  return [...found].filter((p) => !/(^|\/)(node_modules|site-packages|dist-packages|\.\.)(\/|$)|^[\w-]+\.(com|org|io|dev)\//.test(p)).slice(0, MAX_PER_ISSUE);
}
