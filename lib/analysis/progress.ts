/** The steps of one analysis, in order, and the report section each one produces. */
export const STEPS = [
  { id: "details", label: "Fetch repo details", section: "Repo facts" },
  { id: "repo", label: "Read issues, PRs and guides", section: "Setup" },
  { id: "rules", label: "Work out the contribution rules", section: "PR policy" },
  { id: "score", label: "Score issues for you", section: "Matched issues" },
  { id: "report", label: "Write the summary and folder map", section: "Summary and map" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export type AnalysisEvent =
  | { type: "step"; step: StepId; status: "running" }
  /** No duration when the result was kept from an earlier run. */
  | { type: "step"; step: StepId; status: "done"; durationMs?: number; note?: string }
  | { type: "step"; step: StepId; status: "failed"; error: string }
  | { type: "counter"; step: StepId; done: number; total: number }
  | { type: "activity"; message: string };

/** An event with the time it happened (epoch ms). */
export type TimedEvent = AnalysisEvent & { at: number };

export interface StoredEvent {
  seq: number;
  event: TimedEvent;
}

export interface StepState {
  id: StepId;
  label: string;
  section: string;
  status: "waiting" | "running" | "done" | "failed" | "stopped";
  startedAt?: number;
  durationMs?: number;
  note?: string;
  error?: string;
  count?: { done: number; total: number };
}

export interface Progress {
  steps: StepState[];
  /** Newest first. */
  activity: Array<{ at: number; message: string }>;
  /** 1-based number of the step being worked on, or the last one reached. */
  current: number;
  lastEventAt: number | null;
}

/** Rebuilds the state of a run from its events. `live` is false once the run is over. */
export function progressOf(events: readonly StoredEvent[], live: boolean): Progress {
  const steps = new Map<StepId, StepState>(STEPS.map((s) => [s.id, { ...s, status: "waiting" }]));
  const activity: Progress["activity"] = [];
  for (const { event } of events) {
    if (event.type === "activity") {
      activity.unshift({ at: event.at, message: event.message });
      continue;
    }
    const step = steps.get(event.step);
    if (!step) continue;
    if (event.type === "counter") {
      step.count = { done: event.done, total: event.total };
      continue;
    }
    step.status = event.status;
    if (event.status === "running") step.startedAt = event.at;
    if (event.status === "done") {
      step.durationMs = event.durationMs;
      step.note = event.note;
    }
    if (event.status === "failed") step.error = event.error;
  }
  const list = [...steps.values()];
  // A run that was cancelled or killed never reports how its last step ended.
  if (!live) for (const s of list) if (s.status === "running") s.status = "stopped";
  const reached = list.findLastIndex((s) => s.status !== "waiting");
  return { steps: list, activity, current: Math.max(0, reached) + 1, lastEventAt: events.at(-1)?.event.at ?? null };
}

/** With no news for this long, the page says the step is slower than usual. */
export const SLOW_AFTER_MS = 90_000;
/** Scores needed before the speed so far says anything about the rest. */
const MIN_SCORES_FOR_ESTIMATE = 4;
/** Padding for the summary, which comes after the scores. */
const REPORT_MS = 45_000;

/** Time left while issues are being scored, the one step whose speed can be measured; null when unknown. */
export function timeLeftMs({ steps }: Progress, now: number): number | null {
  const score = steps.find((s) => s.id === "score");
  if (score?.status !== "running" || !score.count || score.startedAt === undefined) return null;
  const { done, total } = score.count;
  if (done < MIN_SCORES_FOR_ESTIMATE) return null;
  return ((now - score.startedAt) / done) * (total - done) + REPORT_MS;
}

/** "0:07", "2:14", "1:02:03" */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  return hours > 0 ? `${hours}:${two(minutes)}:${two(s % 60)}` : `${minutes}:${two(s % 60)}`;
}

/** "0.8 s", "12 s", "6 min 12 s" */
export function formatStepTime(ms: number): string {
  if (ms < 9_950) return `${(ms / 1000).toFixed(1)} s`;
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}
