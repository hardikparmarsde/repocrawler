import type { Schema } from "@google/genai";
import { env } from "@/lib/env";
import { anthropic, MODELS as ANTHROPIC_MODELS, estimateCostCents } from "@/lib/anthropic";
import { gemini, GEMINI_MODELS, geminiRetry } from "@/lib/gemini";
import { GROQ_PRICES, groqJson } from "@/lib/groq";
import type { LlmProvider } from "@/lib/analysis/types";

export type LlmRole = "scorer" | "synthesizer";

const ROLES: LlmRole[] = ["scorer", "synthesizer"];

/**
 * Groq takes issue scoring (many small requests) when its key is set. Rules and summaries
 * are few but long, so they go to Gemini or Anthropic first, whose limits fit long prompts.
 */
export function llmProvider(role: LlmRole): LlmProvider {
  if (role === "scorer" && env.GROQ_API_KEY) return "groq";
  if (env.GOOGLE_API_KEY) return "gemini";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  return env.GROQ_API_KEY ? "groq" : "anthropic";
}

const PROVIDER_NAMES: Record<LlmProvider, string> = { gemini: "Gemini", groq: "Groq", anthropic: "Claude" };

export function providerName(role: LlmRole): string {
  return PROVIDER_NAMES[llmProvider(role)];
}

function isFree(provider: LlmProvider): boolean {
  return (provider === "gemini" && env.GEMINI_TIER === "free") || (provider === "groq" && env.GROQ_TIER === "free");
}

/** True when every provider in use is on a free tier. */
export function isFreeTier(): boolean {
  return ROLES.every((r) => isFree(llmProvider(r)));
}

function geminiPaidPrices(): { input: number; output: number } | null {
  const input = env.GEMINI_INPUT_USD_PER_MTOK;
  const output = env.GEMINI_OUTPUT_USD_PER_MTOK;
  return input !== undefined && output !== undefined ? { input, output } : null;
}

/** Cost is known for Anthropic, Groq, free tiers ($0), and paid Gemini when prices are configured. */
export function isCostTracked(): boolean {
  return ROLES.every((r) => llmProvider(r) !== "gemini" || isFree("gemini") || geminiPaidPrices() !== null);
}

/** Effective Gemini requests per minute: GEMINI_RPM, else 5 on free tier and unthrottled on paid. */
export function geminiRpm(): number {
  return env.GEMINI_RPM ?? (env.GEMINI_TIER === "free" ? 5 : 0);
}

export interface LlmJsonResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
  /** Fractional cents. */
  costCents: number;
}

let nextSlotAt = 0;

/** Spaces request starts so a single instance stays under GEMINI_RPM. */
async function throttleGemini(): Promise<void> {
  const rpm = geminiRpm();
  if (rpm <= 0) return;
  const gap = 60_000 / rpm;
  const now = Date.now();
  const slot = Math.max(now, nextSlotAt);
  nextSlotAt = slot + gap;
  if (slot > now) await new Promise((r) => setTimeout(r, slot - now));
}

export async function generateJson(opts: {
  role: LlmRole;
  system: string;
  /** Large shared context; cached on Anthropic. */
  context: string;
  prompt: string;
  geminiSchema: Schema;
  maxTokens: number;
  temperature: number;
}): Promise<LlmJsonResult> {
  const provider = llmProvider(opts.role);

  if (provider === "groq") {
    const r = await groqJson({
      system: `${opts.system} Always return strict JSON.`,
      user: `${opts.context}\n\n${opts.prompt}`.trim(),
      schema: opts.geminiSchema,
      maxTokens: opts.maxTokens,
      temperature: opts.temperature,
    });
    const dollars = isFree("groq") ? 0 : (r.tokensIn * GROQ_PRICES.input + r.tokensOut * GROQ_PRICES.output) / 1_000_000;
    return { ...r, costCents: dollars * 100 };
  }

  if (provider === "gemini") {
    await throttleGemini();
    const resp = await geminiRetry(() =>
      gemini().models.generateContent({
        model: GEMINI_MODELS[opts.role],
        contents: `${opts.context}\n\n${opts.prompt}`,
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          responseSchema: opts.geminiSchema,
          temperature: opts.temperature,
        },
      }),
    );
    const usage = resp.usageMetadata;
    const tokensIn = usage?.promptTokenCount ?? 0;
    // Thinking tokens are billed as output.
    const tokensOut = (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0);
    const prices = isFree("gemini") ? null : geminiPaidPrices();
    return {
      text: resp.text ?? "",
      tokensIn,
      tokensOut,
      costCents: prices ? ((tokensIn * prices.input + tokensOut * prices.output) / 1_000_000) * 100 : 0,
    };
  }

  const model = ANTHROPIC_MODELS[opts.role];
  const resp = await anthropic().messages.create({
    model,
    max_tokens: opts.maxTokens,
    temperature: opts.temperature,
    system: [
      { type: "text", text: `${opts.system} Always return strict JSON.` },
      { type: "text", text: opts.context, cache_control: { type: "ephemeral" } },
    ],
    messages: [{ role: "user", content: opts.prompt }],
  });
  const first = resp.content[0];
  return {
    text: first?.type === "text" ? first.text : "",
    tokensIn: resp.usage.input_tokens,
    tokensOut: resp.usage.output_tokens,
    costCents: estimateCostCents(model, resp.usage),
  };
}

/** Parses the first JSON object in `text`; throws when there is none. */
export function parseJsonObject<T>(text: string): T {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("model returned no JSON");
  return JSON.parse(match[0]) as T;
}
