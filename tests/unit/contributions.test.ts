import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePrUrl } from "../../lib/contributions";

test("accepts real GitHub PR URLs", () => {
  assert.deepEqual(parsePrUrl("https://github.com/refinedev/refine/pull/7686"), { owner: "refinedev", repo: "refine", number: 7686 });
  assert.deepEqual(parsePrUrl("github.com/vercel/next.js/pull/1/files?x=1"), { owner: "vercel", repo: "next.js", number: 1 });
});

test("rejects URLs that only contain a GitHub PR path somewhere", () => {
  assert.equal(parsePrUrl("javascript:alert(1)//github.com/a/b/pull/1"), null);
  assert.equal(parsePrUrl("https://evil.example/github.com/a/b/pull/1"), null);
  assert.equal(parsePrUrl("https://github.com/a/b/issues/1"), null);
});
