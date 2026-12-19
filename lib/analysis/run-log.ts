import type { AnalysisEvent, StepId, TimedEvent } from "./progress";
import type { Checkpoint } from "./types";

export interface RunStore {
  addEvents(events: TimedEvent[]): Promise<void>;
  /** Merges the given parts into what is already saved. */
  save(part: Partial<Checkpoint>): Promise<void>;
}

type Write = { event: TimedEvent } | { part: Partial<Checkpoint> };

/**
 * Records what a run does. Writes happen in the background and strictly in order, so a step is never
 * shown as finished before its result is saved. A failed write is logged and skipped: losing a progress
 * line must not stop the analysis.
 */
export class RunLog {
  private pending: Write[] = [];
  private writing: Promise<void> | null = null;
  private startedAt = new Map<StepId, number>();

  constructor(
    private readonly store: RunStore,
    private readonly now: () => number = Date.now,
  ) {}

  start(step: StepId): void {
    this.startedAt.set(step, this.now());
    this.emit({ type: "step", step, status: "running" });
  }

  done(step: StepId, note?: string): void {
    const startedAt = this.startedAt.get(step);
    const durationMs = startedAt === undefined ? undefined : this.now() - startedAt;
    this.emit({ type: "step", step, status: "done", durationMs, note });
  }

  emit(event: AnalysisEvent): void {
    this.add({ event: { ...event, at: this.now() } });
  }

  say(message: string): void {
    this.emit({ type: "activity", message });
  }

  save(part: Partial<Checkpoint>): void {
    this.add({ part });
  }

  /** Resolves when everything recorded so far has been written. */
  async settled(): Promise<void> {
    while (this.writing) await this.writing;
  }

  private add(write: Write): void {
    this.pending.push(write);
    this.writing ??= this.writeAll();
  }

  private async writeAll(): Promise<void> {
    // Lets events from the same moment go into one insert.
    await Promise.resolve();
    while (this.pending.length > 0) {
      try {
        await this.writeNext();
      } catch (e) {
        console.error("[run log] write failed", e);
      }
    }
    this.writing = null;
  }

  private writeNext(): Promise<void> {
    const first = this.pending[0];
    if ("part" in first) {
      this.pending.shift();
      return this.store.save(first.part);
    }
    const end = this.pending.findIndex((w) => "part" in w);
    const batch = this.pending.splice(0, end === -1 ? this.pending.length : end);
    return this.store.addEvents(batch.flatMap((w) => ("event" in w ? [w.event] : [])));
  }
}
