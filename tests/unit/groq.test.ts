import { test } from "node:test";
import assert from "node:assert/strict";
import { TokenWindow } from "../../lib/quota";

Object.assign(process.env, {
  DATABASE_URL: "postgresql://u:p@localhost/db",
  AUTH_SECRET: "a".repeat(32),
  AUTH_GITHUB_ID: "x",
  AUTH_GITHUB_SECRET: "x",
  GROQ_API_KEY: "test-key",
  GOOGLE_API_KEY: "test-key",
  GROQ_RPM: "0",
});

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const ask = { system: "s", user: "u", maxTokens: 100, temperature: 0 };

async function withFetch<T>(fake: typeof fetch, run: () => Promise<T>): Promise<T> {
  const real = globalThis.fetch;
  globalThis.fetch = fake;
  try {
    return await run();
  } finally {
    globalThis.fetch = real;
  }
}

test("token window makes a request wait only until enough tokens expire", () => {
  const w = new TokenWindow(8_000);
  assert.equal(w.waitMs(5_000, 0), 0);
  const settle = w.add(5_000, 0);
  w.add(2_000, 10_000);
  assert.equal(w.waitMs(3_000, 20_000), 40_000);
  settle(1_000);
  assert.equal(w.waitMs(3_000, 20_000), 0);
});

test("schemas become strict: lower-case types, every field required, nullable kept", async () => {
  const { toStrictJsonSchema } = await import("../../lib/groq");
  const { SYNTHESIS_SCHEMA } = await import("../../lib/gemini");
  const s = toStrictJsonSchema(SYNTHESIS_SCHEMA) as { type: string; required: string[]; properties: Record<string, { type: unknown }>; additionalProperties: boolean };
  assert.equal(s.type, "object");
  assert.equal(s.additionalProperties, false);
  assert.ok(s.required.includes("my_pick_issue_number"));
  assert.deepEqual(s.properties.my_pick_issue_number.type, ["integer", "null"]);
});

test("Groq scores issues while Gemini keeps rules and summaries", async () => {
  const { llmProvider } = await import("../../lib/llm");
  assert.equal(llmProvider("scorer"), "groq");
  assert.equal(llmProvider("synthesizer"), "gemini");
});

test("a Groq reply is returned with its token counts", async () => {
  const { groqJson } = await import("../../lib/groq");
  const { SCORE_SCHEMA } = await import("../../lib/gemini");
  let sent: { model?: string; response_format?: { json_schema: { strict: boolean } } } = {};
  const out = await withFetch(
    async (_url, init) => {
      sent = JSON.parse(String(init?.body));
      return reply(200, { choices: [{ message: { content: '{"a":1}' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
    },
    () => groqJson({ ...ask, schema: SCORE_SCHEMA }),
  );
  assert.deepEqual(out, { text: '{"a":1}', tokensIn: 10, tokensOut: 5 });
  assert.equal(sent.response_format?.json_schema.strict, true);
});

test("a used-up Groq daily limit fails at once, and a bad request isn't retried", async () => {
  const { groqJson } = await import("../../lib/groq");
  const { SCORE_SCHEMA } = await import("../../lib/gemini");
  const { QuotaExhaustedError } = await import("../../lib/quota");
  let calls = 0;
  const failWith = (status: number, headers?: Record<string, string>) =>
    withFetch(async () => (calls++, reply(status, { error: "no" }, headers)), () => groqJson({ ...ask, schema: SCORE_SCHEMA }));
  await assert.rejects(failWith(429, { "retry-after": "7200" }), (e: Error) => e instanceof QuotaExhaustedError && /Groq.*2 hour/.test(e.message));
  await assert.rejects(failWith(400), /Groq 400/);
  assert.equal(calls, 2);
});

test("a prompt over the per-minute token limit is refused without calling Groq", async () => {
  const { groqJson } = await import("../../lib/groq");
  const { SCORE_SCHEMA } = await import("../../lib/gemini");
  let calls = 0;
  await assert.rejects(
    withFetch(async () => (calls++, reply(200, {})), () => groqJson({ ...ask, user: "x".repeat(40_000), schema: SCORE_SCHEMA })),
    /too long/,
  );
  assert.equal(calls, 0);
});
