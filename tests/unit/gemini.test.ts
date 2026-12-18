import { test } from "node:test";
import assert from "node:assert/strict";

test("a used-up daily quota fails at once instead of waiting for hours", async () => {
  process.env.DATABASE_URL ??= "postgresql://u:p@localhost/db";
  process.env.AUTH_SECRET ??= "a".repeat(32);
  process.env.AUTH_GITHUB_ID ??= "x";
  process.env.AUTH_GITHUB_SECRET ??= "x";
  const { geminiRetry } = await import("../../lib/gemini");
  const { QuotaExhaustedError } = await import("../../lib/quota");
  let calls = 0;
  const call = () => {
    calls++;
    return Promise.reject(new Error('429 RESOURCE_EXHAUSTED {"retryDelay":"48547s"}'));
  };
  await assert.rejects(geminiRetry(call), (e: Error) => e instanceof QuotaExhaustedError && /14 hour/.test(e.message));
  assert.equal(calls, 1);
});
