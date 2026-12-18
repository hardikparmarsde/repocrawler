import { test } from "node:test";
import assert from "node:assert/strict";
import { prTurn, type PrActivity } from "../../lib/pr-turn";

const pr = (over: Partial<PrActivity> = {}): PrActivity => ({
  authorLogin: "me", openedAt: "2026-12-01T00:00:00Z", lastCommitAt: null, changesRequested: false, approved: false, replies: [], ...over,
});

test("no reply yet means waiting for a first reply", () => {
  assert.deepEqual(prTurn(pr()), { who: "maintainers", text: "Waiting for a first reply", since: "2026-12-01T00:00:00Z" });
});

test("a newer reply from someone else puts the PR back on you", () => {
  const replies = [{ login: "boss", at: "2026-12-05T00:00:00Z" }];
  assert.equal(prTurn(pr({ replies })).text, "Waiting on you: boss replied");
  assert.equal(prTurn(pr({ replies, changesRequested: true })).text, "Waiting on you: boss asked for changes");
});

test("your later comment or commit hands it back to the maintainers", () => {
  const boss = { login: "boss", at: "2026-12-05T00:00:00Z" };
  assert.equal(prTurn(pr({ replies: [boss, { login: "Me", at: "2026-12-06T00:00:00Z" }] })).who, "maintainers");
  const pushed = prTurn(pr({ replies: [boss], changesRequested: true, lastCommitAt: "2026-12-07T00:00:00Z" }));
  assert.deepEqual([pushed.who, pushed.since], ["maintainers", "2026-12-07T00:00:00Z"]);
});

test("an approved PR waits on the maintainers", () => {
  assert.equal(prTurn(pr({ approved: true, replies: [{ login: "boss", at: "2026-12-05T00:00:00Z" }] })).who, "maintainers");
});
