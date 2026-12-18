import { test } from "node:test";
import assert from "node:assert/strict";
import { filesNamedIn } from "../../lib/analysis/issue-files";

const files = (body: string) => filesNamedIn({ body }, "o/r");

test("paths in text, code, diffs and links to this repo are found once", () => {
  const body = [
    "The bug is in `packages/ui/src/button.tsx`, see ./docs/guide.md:12.",
    "--- a/packages/ui/src/button.tsx",
    "https://github.com/o/r/blob/main/src/index.ts#L10",
  ].join("\n");
  assert.deepEqual(files(body), ["src/index.ts", "packages/ui/src/button.tsx", "docs/guide.md"]);
});

test("installed packages, parent folders, websites and other repos are skipped", () => {
  const body = [
    "at node_modules/react/index.js",
    "/usr/lib/python3/site-packages/x/y.py",
    "import '../lib/a.ts'",
    "see https://example.com/a/b.html and https://github.com/other/repo/blob/main/src/z.ts",
  ].join("\n");
  assert.deepEqual(files(body), []);
});
