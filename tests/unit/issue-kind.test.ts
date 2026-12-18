import { test } from "node:test";
import assert from "node:assert/strict";
import { nonTaskKind } from "../../lib/analysis/issue-kind";
import { issue } from "./helpers";

test("questions are found from a title tag or label", () => {
  assert.equal(nonTaskKind(issue(1, { title: "[Question] Does limit work in SQLite?" })), "question");
  assert.equal(nonTaskKind(issue(1, { title: "Question: how do I configure this?" })), "question");
  assert.equal(nonTaskKind(issue(1, { labels: ["kind/question"] })), "question");
});

test("a bug worded as a question stays a normal issue", () => {
  assert.equal(nonTaskKind(issue(1, { title: "Why can't I bind to a query result?" })), null);
});

test("umbrella issues are found from a title, a label or a checklist of issues", () => {
  assert.equal(nonTaskKind(issue(1, { title: "Improve robustness", body: "- [ ] #2983\n- [ ] #3002\n- [x] #3072" })), "umbrella");
  assert.equal(nonTaskKind(issue(1, { body: "- [ ] https://github.com/o/r/issues/1\r\n- [ ] o/r#2" })), "umbrella");
  assert.equal(nonTaskKind(issue(1, { title: "🚀 Roadmap" })), "umbrella");
  assert.equal(nonTaskKind(issue(1, { title: "Tracking issue for v2" })), "umbrella");
  assert.equal(nonTaskKind(issue(1, { labels: ["epic"] })), "umbrella");
});

test("template checkboxes, single links and similar words are not umbrella issues", () => {
  assert.equal(nonTaskKind(issue(1, { body: "- [x] I have searched for existing issues\n- [x] I can reproduce it, see #12\n- [ ] #13" })), null);
  assert.equal(nonTaskKind(issue(1, { title: "Include stacked PRs in comments and roadmap archiving" })), null);
  assert.equal(nonTaskKind(issue(1, { title: "Fix metadata order", labels: ["Metadata", "error tracking"] })), null);
});
