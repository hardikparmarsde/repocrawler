"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, Circle, CircleSlash, Loader2, X } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import {
  formatClock,
  formatStepTime,
  progressOf,
  SLOW_AFTER_MS,
  timeLeftMs,
  type Progress,
  type StepState,
  type StoredEvent,
} from "@/lib/analysis/progress";

const SHOWN_ACTIVITY = 5;

interface LiveRunProps {
  runId: string;
  name: string;
  /** False once the run failed or was cancelled; the panel then shows how far it got. */
  live: boolean;
  startedAt: number;
  serverNow: number;
  initialEvents: StoredEvent[];
  /** "usually 3–5 min" */
  usually: string;
  cancel: (formData: FormData) => Promise<void>;
  /** Repo facts, shown as soon as they are known. */
  snapshot: ReactNode;
}

/** Tells the user, when they are in another tab, that the run is over. */
function announceEnd(name: string, ok: boolean, notify: boolean) {
  if (!document.hidden) return;
  const title = document.title;
  document.title = `(${ok ? "✓" : "!"}) ${name} – RepoCrawler`;
  document.addEventListener("visibilitychange", () => (document.title = title), { once: true });
  if (!notify) return;
  try {
    new Notification(ok ? `${name}: analysis ready` : `${name}: analysis stopped`, { tag: name });
  } catch {
    // Some phone browsers only allow notifications from a service worker; the tab title still changes.
  }
}

export function LiveRun({ runId, name, live, startedAt, serverNow, initialEvents, usually, cancel, snapshot }: LiveRunProps) {
  const router = useRouter();
  const [events, setEvents] = useState(initialEvents);
  const [now, setNow] = useState(serverNow);
  const [offline, setOffline] = useState(false);
  const [notify, setNotify] = useState<"off" | "on" | "blocked">("off");
  const wantsNotification = useRef(false);
  const lastSeq = useRef(initialEvents.at(-1)?.seq ?? 0);

  // Counts on from the server's clock, so a wrong clock on this computer doesn't matter.
  useEffect(() => {
    if (!live) return;
    const offset = serverNow - Date.now();
    const id = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(id);
  }, [live, serverNow]);

  useEffect(() => {
    if (!live) return;
    let source: EventSource;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      source = new EventSource(`/api/runs/${runId}/events?after=${lastSeq.current}`);
      source.onopen = () => setOffline(false);
      source.onmessage = (e: MessageEvent<string>) => {
        const stored = JSON.parse(e.data) as StoredEvent;
        if (stored.seq <= lastSeq.current) return;
        lastSeq.current = stored.seq;
        setEvents((prev) => [...prev, stored]);
        // A finished step has a new report section, which the server renders.
        if (stored.event.type === "step" && stored.event.status === "done") router.refresh();
      };
      source.addEventListener("end", (e: MessageEvent<string>) => {
        source.close();
        announceEnd(name, e.data === "complete", wantsNotification.current);
        const reload = () => {
          router.refresh();
          // This panel goes away when the new page arrives; until then, keep trying.
          timer = setTimeout(reload, 4000);
        };
        reload();
      });
      source.onerror = () => {
        setOffline(true);
        // The browser reconnects by itself, except after an error response.
        if (source.readyState === EventSource.CLOSED) timer = setTimeout(open, 3000);
      };
    };
    open();
    return () => {
      source.close();
      clearTimeout(timer);
    };
  }, [live, runId, name, router]);

  async function askToNotify() {
    const permission = "Notification" in window ? await Notification.requestPermission() : "denied";
    wantsNotification.current = permission === "granted";
    setNotify(permission === "granted" ? "on" : "blocked");
  }

  const progress = progressOf(events, live);
  const { steps, current, lastEventAt } = progress;
  const active = steps[current - 1];
  const left = live ? timeLeftMs(progress, now) : null;
  const slow = live && now - (lastEventAt ?? startedAt) > SLOW_AFTER_MS;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`text-sm px-4 py-1.5 rounded-full border ${
            live ? "border-sky-700 bg-sky-950/50 text-sky-200" : "border-zinc-700 bg-zinc-900 text-zinc-300"
          }`}
        >
          {live ? "Analyzing" : "Stopped"} · step {current} of {steps.length}
        </span>
        {live && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-400">
            <span className="tabular-nums">
              {formatClock(now - startedAt)} elapsed · {left === null ? usually : `about ${Math.ceil(left / 60_000)} min left`}
            </span>
            <button
              type="button"
              onClick={askToNotify}
              disabled={notify !== "off"}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-zinc-700 hover:bg-zinc-800 disabled:text-zinc-500"
            >
              <Bell aria-hidden className="w-3 h-3" />
              {notify === "off" ? "Notify me" : notify === "on" ? "We’ll notify you" : "Notifications are blocked"}
            </button>
            <form action={cancel}>
              <input type="hidden" name="runId" value={runId} />
              <SubmitButton pendingLabel="Cancelling…" className="text-xs px-3 py-1.5 rounded-md border border-zinc-700 hover:bg-zinc-800">
                Cancel
              </SubmitButton>
            </form>
          </div>
        )}
      </div>

      <p role="status" className="sr-only">
        Step {current} of {steps.length}: {active.label}, {active.status}
      </p>
      {live && (
        <p className={`text-xs ${offline || slow ? "text-amber-300" : "text-zinc-500"}`}>
          {offline
            ? "Lost the connection. Reconnecting; the analysis is still running."
            : slow
              ? `“${active.label}” is taking longer than usual. Still working.`
              : notify === "on"
                ? "We’ll notify you as long as this tab stays open on this page. You can switch to another tab."
                : "You can leave this page. The analysis keeps running and will be under Recent analyses."}
        </p>
      )}

      {snapshot}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 min-w-0">
          <h2 className="font-semibold mb-3">Plan</h2>
          <ol className="space-y-3 text-sm">
            {steps.map((s) => (
              <Step key={s.id} step={s} />
            ))}
          </ol>
        </section>
        <Activity activity={progress.activity} live={live} />
      </div>

      <section>
        <h2 className="font-semibold mb-3">Report sections fill in as each step finishes</h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {steps.map((s) => (
            <SectionCard key={s.id} step={s} />
          ))}
        </div>
      </section>
    </div>
  );
}

const ICONS: Record<StepState["status"], ReactNode> = {
  done: <Check aria-hidden className="w-4 h-4 text-emerald-400" />,
  running: <Loader2 aria-hidden className="w-4 h-4 text-sky-400 motion-safe:animate-spin" />,
  waiting: <Circle aria-hidden className="w-4 h-4 text-zinc-700" />,
  failed: <X aria-hidden className="w-4 h-4 text-red-400" />,
  stopped: <CircleSlash aria-hidden className="w-4 h-4 text-amber-400" />,
};

const STEP_COLOR: Record<StepState["status"], string> = {
  done: "text-zinc-300",
  running: "font-medium",
  waiting: "text-zinc-500",
  failed: "text-red-300",
  stopped: "text-zinc-300",
};

function stepTime(s: StepState): string {
  if (s.status === "waiting") return "";
  if (s.status === "done") return s.durationMs === undefined ? "" : formatStepTime(s.durationMs);
  return s.status;
}

function Step({ step: s }: { step: StepState }) {
  return (
    <li className="flex items-start gap-3" aria-current={s.status === "running" ? "step" : undefined}>
      <span className="pt-0.5">{ICONS[s.status]}</span>
      <span className={`flex-1 min-w-0 ${STEP_COLOR[s.status]}`}>
        {s.label}
        {s.count && ` · ${s.count.done} of ${s.count.total}`}
        {s.note && <span className="text-zinc-500"> · {s.note}</span>}
        <span className="sr-only">, {s.status}</span>
      </span>
      <span aria-hidden className="text-xs text-zinc-500 tabular-nums shrink-0 pt-0.5">
        {stepTime(s)}
      </span>
    </li>
  );
}

function Activity({ activity, live }: { activity: Progress["activity"]; live: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? activity : activity.slice(0, SHOWN_ACTIVITY);
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 min-h-60 min-w-0">
      <h2 className="font-semibold mb-3">{live ? "Live activity" : "Activity"}</h2>
      {activity.length === 0 && <p className="text-sm text-zinc-500">{live ? "Contacting GitHub…" : "Nothing was recorded."}</p>}
      <ul className={`space-y-3 text-sm ${all ? "max-h-80 overflow-y-auto" : ""}`}>
        {shown.map((a, i) => (
          <li key={activity.length - i} className="flex gap-3">
            <span aria-hidden className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${i === 0 && live ? "bg-sky-500" : "bg-zinc-700"}`} />
            <span className={`min-w-0 truncate ${i === 0 ? "text-zinc-200" : "text-zinc-500"}`} title={a.message}>
              {a.message}
            </span>
          </li>
        ))}
      </ul>
      {activity.length > SHOWN_ACTIVITY && (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm text-sky-400 hover:underline">
          {all ? "Show fewer" : `Show all ${activity.length}`}
        </button>
      )}
    </section>
  );
}

function SectionCard({ step: s }: { step: StepState }) {
  const box = "rounded-xl border p-4 min-h-24 text-sm";
  if (s.status === "done") {
    const title = <div className="font-medium">{s.section}</div>;
    // The last section only exists in the full report, which replaces this page.
    if (s.id === "report") {
      return (
        <div className={`${box} border-zinc-800 bg-zinc-900`}>
          {title}
          <div className="text-emerald-400 mt-2">Ready</div>
        </div>
      );
    }
    return (
      <a href={`#section-${s.id}`} className={`${box} block border-zinc-800 bg-zinc-900 hover:border-zinc-600`}>
        {title}
        <div className="text-emerald-400 mt-2">Ready · View</div>
      </a>
    );
  }
  if (s.status === "running") {
    return (
      <div className={`${box} border-sky-600 bg-sky-950/40`}>
        <div className="font-medium">{s.section}</div>
        <div className="text-sky-200 mt-2">Working…</div>
      </div>
    );
  }
  return (
    <div className={`${box} border-zinc-800 text-zinc-500`}>
      <div className="font-medium">{s.section}</div>
      {s.status === "waiting" ? (
        <div aria-hidden className="mt-3 space-y-2">
          <div className="h-2 w-4/5 rounded bg-zinc-800" />
          <div className="h-2 w-1/2 rounded bg-zinc-800" />
        </div>
      ) : (
        <div className="text-amber-300 mt-2">Not finished</div>
      )}
    </div>
  );
}
