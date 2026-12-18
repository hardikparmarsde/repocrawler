import { test } from "node:test";
import assert from "node:assert/strict";
import { OutOfTimeError, sleepUntilDeadline, withTimeout } from "../../lib/deadline";

process.env.DATABASE_URL ??= "postgresql://u:p@localhost/db";
process.env.AUTH_SECRET ??= "a".repeat(32);
process.env.AUTH_GITHUB_ID ??= "x";
process.env.AUTH_GITHUB_SECRET ??= "x";

const never = () => new Promise<never>(() => {});

test("a call that never answers is cut off and told to stop", async () => {
  let signal: AbortSignal | undefined;
  await assert.rejects(
    withTimeout(20, "X", (s) => {
      signal = s;
      return never();
    }),
    OutOfTimeError,
  );
  assert.equal(signal?.aborted, true);
  assert.equal(await withTimeout(1000, "X", async () => 5), 5);
});

test("a wait that can't finish in time fails at once", async () => {
  const start = Date.now();
  await assert.rejects(sleepUntilDeadline(60_000, start + 1_000, "X"), OutOfTimeError);
  assert.ok(Date.now() - start < 500);
});

test("Gemini stops at the deadline when it hangs or stays busy", async () => {
  const { geminiRetry } = await import("../../lib/gemini");
  await assert.rejects(geminiRetry(never, Date.now() + 30), OutOfTimeError);
  let calls = 0;
  const busy = () => {
    calls++;
    return Promise.reject(new Error("503 UNAVAILABLE"));
  };
  await assert.rejects(geminiRetry(busy, Date.now() + 500), OutOfTimeError);
  assert.equal(calls, 1);
});
