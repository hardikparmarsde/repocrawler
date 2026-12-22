import { GoogleGenAI, Type } from "@google/genai";
import { env } from "@/lib/env";
import { OutOfTimeError, sleepUntilDeadline, withTimeout } from "@/lib/deadline";
import { MAX_RETRY_WAIT_S, QuotaExhaustedError } from "@/lib/quota";

let _client: GoogleGenAI | null = null;

export function gemini(): GoogleGenAI {
  if (!env.GOOGLE_API_KEY) {
    throw new Error("GOOGLE_API_KEY not set.");
  }
  if (!_client) {
    _client = new GoogleGenAI({ apiKey: env.GOOGLE_API_KEY });
  }
  return _client;
}

// Model IDs — Google deprecates versions periodically. If you see
// NOT_FOUND errors, check https://ai.google.dev/gemini-api/docs/models for current IDs.
export const GEMINI_MODELS = {
  scorer: "gemini-3.8-flash",      // used for per-issue scoring (parallel)
  synthesizer: "gemini-3.8-flash", // used for final synthesis
} as const;

// Retry wrapper for Gemini calls. Handles transient 429/503 by waiting
// with exponential backoff. Final attempt lets the error through.
// For 429 RESOURCE_EXHAUSTED we parse Google's retryDelay hint when present.
// With a deadline (epoch ms), a call that hangs is cut off there.
export async function geminiRetry<T>(
  fn: (signal?: AbortSignal) => Promise<T>,
  deadline = Infinity,
  attempts = 4,
  baseDelayMs = 2_000,
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      if (deadline === Infinity) return await fn();
      return await withTimeout(deadline - Date.now(), "Gemini", fn);
    } catch (err) {
      if (err instanceof OutOfTimeError) throw err;
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit =
        msg.includes("429") || /RESOURCE_EXHAUSTED/i.test(msg);
      const isUnavailable =
        msg.includes("503") || /UNAVAILABLE|high demand/i.test(msg);
      if (!isRateLimit && !isUnavailable) throw err;
      if (i === attempts - 1) throw err;

      // Prefer Google's suggested retryDelay if we can extract it.
      let delay: number;
      const retryHint = msg.match(/retryDelay"?\s*:\s*"?(\d+)s/i);
      if (isRateLimit && retryHint && Number(retryHint[1]) > MAX_RETRY_WAIT_S) {
        throw new QuotaExhaustedError("Gemini", Number(retryHint[1]));
      }
      if (isRateLimit && retryHint) {
        delay = (Number(retryHint[1]) + 2) * 1000;
      } else {
        delay = baseDelayMs * Math.pow(2, i) + Math.random() * 500;
      }
      console.log(
        `[geminiRetry] attempt ${i + 1}/${attempts} failed (${isRateLimit ? "429" : "503"}), waiting ${(delay / 1000).toFixed(1)}s...`,
      );
      await sleepUntilDeadline(delay, deadline, "Gemini");
    }
  }
  throw lastErr;
}

// Schema for issue scoring — Gemini supports structured output natively.
export const SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    difficulty: { type: Type.INTEGER, minimum: 1, maximum: 5 },
    estimated_hours: { type: Type.NUMBER },
    skill_tags: { type: Type.ARRAY, items: { type: Type.STRING } },
    rationale: { type: Type.STRING },
    is_task: { type: Type.BOOLEAN },
  },
  required: ["difficulty", "estimated_hours", "skill_tags", "rationale", "is_task"],
};

export const SYNTHESIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    codebase_map: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING },
          purpose: { type: Type.STRING },
          difficulty: { type: Type.STRING, enum: ["beginner", "intermediate", "advanced"] },
        },
        required: ["path", "purpose", "difficulty"],
      },
    },
    conventions: {
      type: Type.OBJECT,
      properties: {
        pr_title_format: { type: Type.STRING },
        commit_style: { type: Type.STRING },
        tests_required: { type: Type.STRING },
        local_dev_command: { type: Type.STRING },
      },
      required: ["pr_title_format", "commit_style", "tests_required", "local_dev_command"],
    },
    my_pick_issue_number: { type: Type.INTEGER, nullable: true },
    my_pick_justification: { type: Type.STRING },
  },
  required: ["summary", "codebase_map", "conventions", "my_pick_justification"],
};

export const RULES_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    policy: {
      type: Type.STRING,
      enum: ["open", "discuss_first", "assignment_required", "label_required", "maintainers_only", "unknown"],
    },
    policy_quote: { type: Type.STRING },
    policy_source: { type: Type.STRING },
    required_label: { type: Type.STRING, nullable: true },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          item: { type: Type.STRING },
          quote: { type: Type.STRING },
          source: { type: Type.STRING },
        },
        required: ["item", "quote", "source"],
      },
    },
    conventions: {
      type: Type.OBJECT,
      properties: {
        pr_title: { type: Type.OBJECT, nullable: true, properties: { text: { type: Type.STRING }, quote: { type: Type.STRING }, source: { type: Type.STRING } }, required: ["text", "quote", "source"] },
        commits: { type: Type.OBJECT, nullable: true, properties: { text: { type: Type.STRING }, quote: { type: Type.STRING }, source: { type: Type.STRING } }, required: ["text", "quote", "source"] },
        tests: { type: Type.OBJECT, nullable: true, properties: { text: { type: Type.STRING }, quote: { type: Type.STRING }, source: { type: Type.STRING } }, required: ["text", "quote", "source"] },
      },
    },
    external_guide_url: { type: Type.STRING, nullable: true },
    summary: { type: Type.STRING },
  },
  required: ["policy", "policy_quote", "policy_source", "checklist", "conventions", "summary"],
};
