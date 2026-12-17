import type { Schema } from "@google/genai";
import { env } from "@/lib/env";
import { anthropic, MODELS as ANTHROPIC_MODELS, estimateCostCents } from "@/lib/anthropic";
import { gemini, GEMINI_MODELS, geminiRetry } from "@/lib/gemini";
import type { LlmProvider } from "@/lib/analysis/types";

export type LlmRole = "scorer" | "synthesizer";

export function llmProvider(): LlmProvider {
  return env.GOOGLE_API_KEY ? "gemini" : "anthropic";
}

export function isFreeTier(): boolean {
  return llmProvider() === "gemini" && env.GEMINI_TIER === "free";
}

/** Cost is known for Anthropic and for the Gemini free tier ($0); not for paid Gemini. */
export function isCostTracked(): boolean {
  return llmProvider() === "anthropic" || isFreeTier();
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
async function throttle(): Promise<void> {
  if (llmProvider() !== "gemini" || env.GEMINI_RPM <= 0) return;
  const gap = 60_000 / env.GEMINI_RPM;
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
  await throttle();

  if (llmProvider() === "gemini") {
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
    return {
      text: resp.text ?? "",
      tokensIn: resp.usageMetadata?.promptTokenCount ?? 0,
      tokensOut: resp.usageMetadata?.candidatesTokenCount ?? 0,
      costCents: 0,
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
