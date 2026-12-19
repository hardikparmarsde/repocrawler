import { test } from "node:test";
import assert from "node:assert/strict";
import { formatClock, formatStepTime, progressOf, timeLeftMs, type AnalysisEvent, type StoredEvent } from "../../lib/analysis/progress";
import { RunLog, type RunStore } from "../../lib/analysis/run-log";
import { describeFailure } from "../../lib/analysis/failure";
import { OutOfTimeError } from "../../lib/deadline";
import { QuotaExhaustedError } from "../../lib/quota";
import { parseRepoUrl } from "../../lib/github";

const stored = (...events: AnalysisEvent[]): StoredEvent[] =>
  events.map((event, i) => ({ seq: i + 1, event: { ...event, at: i * 1000 } }));

const halfway = stored(
  { type: "step", step: "details", status: "running" },
  { type: "step", step: "details", status: "done", durationMs: 800 },
  { type: "activity", message: "first" },
  { type: "step", step: "repo", status: "done", note: "kept from the last run" },
  { type: "step", step: "rules", status: "done", durationMs: 5000 },
  { type: "activity", message: "second" },
  { type: "step", step: "score", status: "running" },
  { type: "counter", step: "score", done: 5, total: 15 },
);

test("a run's state is rebuilt from its events", () => {
  const p = progressOf(halfway, true);
  assert.deepEqual(p.steps.map((s) => s.status), ["done", "done", "done", "running", "waiting"]);
  assert.equal(p.current, 4);
  assert.deepEqual(p.steps[3].count, { done: 5, total: 15 });
  assert.equal(p.steps[1].note, "kept from the last run");
  assert.deepEqual(p.activity.map((a) => a.message), ["second", "first"]);
  assert.equal(progressOf([], true).current, 1);
});

test("a step still running when the run is over is shown as stopped", () => {
  assert.equal(progressOf(halfway, false).steps[3].status, "stopped");
  const failed = stored({ type: "step", step: "score", status: "running" }, { type: "step", step: "score", status: "failed", error: "busy" });
  assert.equal(progressOf(failed, false).steps[3].status, "failed");
});

test("time left is only estimated once enough issues are scored", () => {
  const p = progressOf(halfway, true);
  // 5 issues in 50 s, 10 to go: 100 s plus 45 s for the summary.
  assert.equal(timeLeftMs(p, 6000 + 50_000), 145_000);
  p.steps[3].count!.done = 2;
  assert.equal(timeLeftMs(p, 60_000), null);
});

test("times are readable", () => {
  assert.equal(formatClock(134_000), "2:14");
  assert.equal(formatClock(3_723_000), "1:02:03");
  assert.equal(formatStepTime(800), "0.8 s");
  assert.equal(formatStepTime(9_990), "10 s");
  assert.equal(formatStepTime(372_000), "6 min 12 s");
});

test("results are saved before their step is shown as done, and failed writes don't stop the log", async () => {
  const writes: string[] = [];
  const store: RunStore = {
    async addEvents(events) {
      await new Promise((r) => setTimeout(r, 1));
      writes.push(events.map((e) => (e.type === "step" ? e.status : e.type)).join("+"));
    },
    async save(part) {
      if ("matched" in part) throw new Error("database is away");
      writes.push(`save ${Object.keys(part)}`);
    },
  };
  const log = new RunLog(store);
  log.start("score");
  log.say("hello");
  log.save({ scores: [] });
  log.done("score");
  log.save({ matched: [] });
  log.start("report");
  await log.settled();
  assert.deepEqual(writes, ["running+activity", "save scores", "done", "running"]);
  log.done("report");
  await log.settled();
  assert.equal(writes.at(-1), "done");
});

test("failures are explained without the raw error", () => {
  const now = 1_000_000_000_000;
  const limited = { name: "HttpError", status: 403, response: { headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(now / 1000 + 600) } } };
  assert.match(describeFailure(limited, now), /request limit.*in about 10 minutes/);
  assert.match(describeFailure({ name: "GraphqlResponseError", errors: [{ type: "RATE_LIMITED" }], headers: {} }), /in a few minutes/);
  assert.match(describeFailure({ name: "HttpError", status: 403, message: "SAML" }), /refused access/);
  assert.match(describeFailure({ name: "HttpError", status: 502 }), /GitHub isn't responding/);
  assert.match(describeFailure(new Error("Groq 503: overloaded")), /AI service is busy/);
  assert.match(describeFailure(new QuotaExhaustedError("Gemini", 7200)), /daily limit/);
  assert.match(describeFailure(new OutOfTimeError("Gemini")), /longer than one run/);
  assert.doesNotMatch(describeFailure(new Error("password=hunter2")), /hunter2/);
});

test("repo links of every common shape are understood", () => {
  const next = { owner: "vercel", repo: "next.js" };
  for (const input of [
    "vercel/next.js",
    " https://github.com/vercel/next.js ",
    "https://github.com/vercel/next.js.git",
    "https://github.com/vercel/next.js/tree/canary/packages",
    "https://github.com/vercel/next.js?tab=readme-ov-file",
    "https://github.com/vercel/next.js#readme",
    "git@github.com:vercel/next.js.git",
  ]) {
    assert.deepEqual(parseRepoUrl(input), next, input);
  }
  // The name contains ".git" but doesn't end with it.
  assert.deepEqual(parseRepoUrl("https://github.com/octocat/octocat.github.io"), { owner: "octocat", repo: "octocat.github.io" });
  assert.equal(parseRepoUrl("not a repo"), null);
});
