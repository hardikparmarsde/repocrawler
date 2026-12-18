/** Waits longer than this mean a daily limit, not a per-minute one. */
export const MAX_RETRY_WAIT_S = 120;

/** The provider's quota will not reset soon, so retrying is pointless. */
export class QuotaExhaustedError extends Error {
  constructor(provider: string, waitSeconds: number) {
    super(`${provider}'s daily limit is used up. Try again in about ${Math.ceil(waitSeconds / 3600)} hour(s).`);
    this.name = "QuotaExhaustedError";
  }
}

/** Tracks tokens used in the last 60 seconds so requests stay under a tokens-per-minute limit. */
export class TokenWindow {
  private used: Array<{ at: number; tokens: number }> = [];

  constructor(private readonly limit: number) {}

  /** Milliseconds to wait before `tokens` more fit; 0 when they fit now. */
  waitMs(tokens: number, now: number): number {
    this.used = this.used.filter((u) => now - u.at < 60_000);
    let total = this.used.reduce((sum, u) => sum + u.tokens, 0);
    if (total + tokens <= this.limit) return 0;
    for (const u of this.used) {
      total -= u.tokens;
      if (total + tokens <= this.limit) return u.at + 60_000 - now;
    }
    return 60_000;
  }

  /** Records a request; the returned function replaces the estimate with the real count. */
  add(tokens: number, now: number): (actual: number) => void {
    const entry = { at: now, tokens };
    this.used.push(entry);
    return (actual) => {
      entry.tokens = actual;
    };
  }
}
