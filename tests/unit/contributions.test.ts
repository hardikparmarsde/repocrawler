import { test } from "node:test";
import assert from "node:assert/strict";
import { isPrAuthor, parsePrUrl, prStatusToContributionStatus } from "../../lib/contributions";

test("accepts real GitHub PR URLs", () => {
  assert.deepEqual(parsePrUrl("https://github.com/refinedev/refine/pull/7686"), { owner: "refinedev", repo: "refine", number: 7686 });
  assert.deepEqual(parsePrUrl("github.com/vercel/next.js/pull/1/files?x=1"), { owner: "vercel", repo: "next.js", number: 1 });
});

test("rejects URLs that only contain a GitHub PR path somewhere", () => {
  assert.equal(parsePrUrl("javascript:alert(1)//github.com/a/b/pull/1"), null);
  assert.equal(parsePrUrl("https://evil.example/github.com/a/b/pull/1"), null);
  assert.equal(parsePrUrl("https://github.com/a/b/issues/1"), null);
});

test("a closed draft PR is closed, not draft", () => {
  assert.equal(prStatusToContributionStatus({ merged: false, draft: true, state: "closed" }), "closed");
  assert.equal(prStatusToContributionStatus({ merged: false, draft: true, state: "open" }), "draft");
  assert.equal(prStatusToContributionStatus({ merged: true, draft: false, state: "closed" }), "merged");
  assert.equal(prStatusToContributionStatus({ merged: false, draft: false, state: "open" }), "open");
});

test("only the PR author's GitHub account counts as the author", () => {
  assert.equal(isPrAuthor({ authorId: "123" }, "123"), true);
  assert.equal(isPrAuthor({ authorId: "123" }, "456"), false);
  assert.equal(isPrAuthor({ authorId: null }, "123"), false);
  assert.equal(isPrAuthor({ authorId: "123" }, null), false);
});
