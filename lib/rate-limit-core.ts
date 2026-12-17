export const WINDOW_MS = 24 * 60 * 60 * 1000;

export interface RateLimitStatus {
  used: number;
  limit: number | null;
  remaining: number | null;
  resetsAt: Date | null;
  isLimited: boolean;
}

/** `limit` null means no limit. The window resets 24h after the oldest request in it. */
export function computeRateLimitStatus(used: number, oldestInWindow: Date | null, limit: number | null): RateLimitStatus {
  if (limit === null) {
    return { used, limit: null, remaining: null, resetsAt: null, isLimited: false };
  }
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resetsAt: oldestInWindow ? new Date(oldestInWindow.getTime() + WINDOW_MS) : null,
    isLimited: used >= limit,
  };
}

/** Human-friendly "resets in Xh Ym" string. Null if no reset time. */
export function formatResetTime(resetsAt: Date | null, now: number = Date.now()): string | null {
  if (!resetsAt) return null;
  const ms = resetsAt.getTime() - now;
  if (ms <= 0) return "now";
  const hours = Math.floor(ms / (60 * 60 * 1000));
  const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
