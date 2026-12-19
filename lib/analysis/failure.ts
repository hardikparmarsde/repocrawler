import { OutOfTimeError } from "@/lib/deadline";
import { QuotaExhaustedError } from "@/lib/quota";

/** Stored as the error of a run the user cancelled; the pages show it as "cancelled", not "failed". */
export const CANCELLED_MESSAGE = "You cancelled this analysis. Finished parts are saved.";

/** The parts of Octokit's REST and GraphQL errors used here. */
interface GithubErrorLike {
  name?: string;
  status?: number;
  message?: string;
  headers?: Record<string, string | undefined>;
  response?: { headers?: Record<string, string | undefined> };
  errors?: Array<{ type?: string }>;
}

function githubLimitWait(e: GithubErrorLike, now: number): string | null {
  const headers = e.response?.headers ?? e.headers ?? {};
  const limited =
    e.errors?.some((x) => x.type === "RATE_LIMITED") ||
    ((e.status === 403 || e.status === 429) &&
      (headers["x-ratelimit-remaining"] === "0" || headers["retry-after"] !== undefined || /rate limit/i.test(e.message ?? "")));
  if (!limited) return null;
  const seconds = Number(headers["retry-after"]) || Number(headers["x-ratelimit-reset"]) - now / 1000;
  if (!(seconds > 0)) return "in a few minutes";
  const minutes = Math.ceil(seconds / 60);
  return `in about ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/** What went wrong and what to do about it, in words for the user. Never the raw error. */
export function describeFailure(err: unknown, now = Date.now()): string {
  if (err instanceof QuotaExhaustedError) return err.message;
  if (err instanceof OutOfTimeError) return "It took longer than one run is allowed. Retry to continue from here.";
  const e = (err && typeof err === "object" ? err : {}) as GithubErrorLike;

  const wait = githubLimitWait(e, now);
  if (wait) return `GitHub's request limit for your account is reached. Try again ${wait}.`;
  if (e.errors?.length && e.errors.every((x) => x.type === "NOT_FOUND")) {
    return "GitHub can't find this repository any more. It may have been deleted, renamed or made private.";
  }
  if (e.name === "HttpError" || e.name === "GraphqlResponseError") {
    if (e.status === 401) return "GitHub no longer accepts your sign-in. Sign out, sign in again, then retry.";
    if (e.status === 403) return "GitHub refused access to this repository.";
    return "GitHub isn't responding properly right now. Try again in a few minutes.";
  }
  if (/\b(429|5\d\d)\b|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded/i.test(e.message ?? "")) {
    return "The AI service is busy right now. Try again in a few minutes.";
  }
  return "RepoCrawler hit an unexpected problem. Retry, and if it keeps happening, report it on GitHub.";
}
