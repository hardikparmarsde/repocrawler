import { env } from "@/lib/env";
import { sleepUntilDeadline, withTimeout } from "@/lib/deadline";
import { MAX_RETRY_WAIT_S, QuotaExhaustedError, TokenWindow } from "@/lib/quota";

// Model IDs and free limits: https://console.groq.com/docs/models and /docs/rate-limits
export const GROQ_MODEL = "openai/gpt-oss-120b";
/** USD per 1M tokens, from Groq's models page (Dec 2026). */
export const GROQ_PRICES = { input: 0.33, output: 0.71 };

const URL = "https://api.groq.com/openai/v1/chat/completions";
const ATTEMPTS = 5;
/** Room for the model's reasoning, which counts as output. */
const REASONING_TOKENS = 1_000;

/** Requests per minute; 0 = no throttle. */
export function groqRpm(): number {
  return env.GROQ_RPM ?? (env.GROQ_TIER === "free" ? 10 : 0);
}

/** Tokens per minute; 0 = no throttle. */
export function groqTpm(): number {
  return env.GROQ_TPM ?? (env.GROQ_TIER === "free" ? 8_000 : 0);
}

type GeminiStyleSchema = {
  type?: unknown;
  nullable?: boolean;
  enum?: string[];
  items?: unknown;
  properties?: Record<string, unknown>;
};

/** Converts our Gemini schemas to the JSON Schema subset Groq's strict mode accepts. */
export function toStrictJsonSchema(input: unknown): Record<string, unknown> {
  const s = input as GeminiStyleSchema;
  const type = String(s.type).toLowerCase();
  const out: Record<string, unknown> = { type: s.nullable ? [type, "null"] : type };
  if (s.enum) out.enum = s.enum;
  if (s.items) out.items = toStrictJsonSchema(s.items);
  if (s.properties) {
    out.properties = Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, toStrictJsonSchema(v)]));
    out.required = Object.keys(s.properties); // strict mode needs every field listed
    out.additionalProperties = false;
  }
  return out;
}

let tokens: TokenWindow | null = null;
let nextSlotAt = 0;
let queue: Promise<unknown> = Promise.resolve();

/** Waits for a free request slot, one caller at a time, and reserves the estimated tokens. */
function reserve(estimate: number, deadline: number): Promise<(actual: number) => void> {
  const turn = queue.then(async () => {
    const tpm = groqTpm();
    const rpm = groqRpm();
    if (tpm > 0 && estimate > tpm) {
      throw new Error(`Prompt is too long for Groq's limit of ${tpm} tokens per minute.`);
    }
    tokens ??= new TokenWindow(tpm > 0 ? tpm : Infinity);
    for (;;) {
      const now = Date.now();
      const wait = Math.max(nextSlotAt - now, tokens.waitMs(estimate, now));
      if (wait <= 0) break;
      await sleepUntilDeadline(wait, deadline, "Groq");
    }
    const now = Date.now();
    nextSlotAt = rpm > 0 ? now + 60_000 / rpm : now;
    return tokens.add(estimate, now);
  });
  queue = turn.catch(() => undefined);
  return turn;
}

export interface GroqResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

export async function groqJson(opts: {
  system: string;
  user: string;
  schema: unknown;
  maxTokens: number;
  temperature: number;
  /** Epoch ms after which waiting is pointless. */
  deadline?: number;
}): Promise<GroqResult> {
  const deadline = opts.deadline ?? Infinity;
  if (!env.GROQ_API_KEY) throw new Error("GROQ_API_KEY not set.");
  const body = JSON.stringify({
    model: GROQ_MODEL,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
    temperature: opts.temperature,
    max_completion_tokens: opts.maxTokens + REASONING_TOKENS,
    reasoning_effort: "low",
    response_format: {
      type: "json_schema",
      json_schema: { name: "result", strict: true, schema: toStrictJsonSchema(opts.schema) },
    },
  });
  const estimate = Math.ceil((opts.system.length + opts.user.length) / 4) + opts.maxTokens;

  for (let attempt = 1; ; attempt++) {
    const settle = await reserve(estimate, deadline);
    const send = (signal?: AbortSignal) =>
      fetch(URL, {
        method: "POST",
        headers: { authorization: `Bearer ${env.GROQ_API_KEY}`, "content-type": "application/json" },
        body,
        signal,
      });
    const res = await (deadline === Infinity ? send() : withTimeout(deadline - Date.now(), "Groq", send));
    if (res.ok) {
      const data = (await res.json()) as {
        choices: Array<{ message: { content: string | null } }>;
        usage?: { prompt_tokens: number; completion_tokens: number; prompt_tokens_details?: { cached_tokens?: number } };
      };
      const tokensIn = data.usage?.prompt_tokens ?? 0;
      const tokensOut = data.usage?.completion_tokens ?? 0;
      // Cached prompt tokens don't count towards Groq's limits.
      settle(tokensIn + tokensOut - (data.usage?.prompt_tokens_details?.cached_tokens ?? 0));
      return { text: data.choices[0]?.message.content ?? "", tokensIn, tokensOut };
    }

    settle(0);
    const message = (await res.text()).slice(0, 300);
    const hinted = Number(res.headers.get("retry-after"));
    if (res.status === 429 && hinted > MAX_RETRY_WAIT_S) throw new QuotaExhaustedError("Groq", hinted);
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= ATTEMPTS) throw new Error(`Groq ${res.status}: ${message}`);
    const waitS = hinted > 0 ? hinted + 1 : 2 ** attempt;
    console.log(`[groq] attempt ${attempt}/${ATTEMPTS} failed (${res.status}), waiting ${waitS}s...`);
    await sleepUntilDeadline(waitS * 1000, deadline, "Groq");
  }
}
