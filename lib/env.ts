import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().url(),
    AUTH_SECRET: z.string().min(32),
    AUTH_GITHUB_ID: z.string().min(1),
    AUTH_GITHUB_SECRET: z.string().min(1),
    // ONE of these is required at analysis time.
    // Pipeline prefers GOOGLE_API_KEY (free tier) if both set.
    ANTHROPIC_API_KEY: z.string().optional(),
    GOOGLE_API_KEY: z.string().optional(),
    // Scores issues when set; free limits are per minute and per day.
    GROQ_API_KEY: z.string().optional(),
    // "paid" when the Groq account is on a billed plan (no throttling by default).
    GROQ_TIER: z.enum(["free", "paid"]).default("free"),
    // Override when your limits differ: https://console.groq.com/settings/limits
    GROQ_RPM: z.coerce.number().min(0).optional(),
    GROQ_TPM: z.coerce.number().min(0).optional(),
    // Optional GitHub PAT for scripts/CLI (user OAuth token is used in-app).
    GITHUB_TOKEN: z.string().optional(),
    // Max analyses per user per rolling 24h. Unset or 0 = unlimited.
    DAILY_ANALYSIS_LIMIT: z.coerce.number().int().min(0).optional(),
    // Gemini requests per minute. Default: 5 on the free tier, no throttle on paid.
    GEMINI_RPM: z.coerce.number().min(0).optional(),
    // "paid" when the Gemini key is billed.
    GEMINI_TIER: z.enum(["free", "paid"]).default("free"),
    // Paid-tier prices in USD per 1M tokens, copied from your Google billing page.
    // Without both, paid-tier cost is shown as "not tracked".
    GEMINI_INPUT_USD_PER_MTOK: z.coerce.number().min(0).optional(),
    GEMINI_OUTPUT_USD_PER_MTOK: z.coerce.number().min(0).optional(),
    // How many issues are scored at the same time.
    SCORE_CONCURRENCY: z.coerce.number().int().min(1).default(5),
    // Phase 5+
    VOYAGE_API_KEY: z.string().optional(),
    REDIS_URL: z.string().optional(),
  },
  client: {},
  experimental__runtimeEnv: {},
});
