"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type ActiveAnalysis = {
  id: string;
  owner: string;
  repo: string;
  status: string;
};

export function AnalysisStatusPill({
  initial,
}: {
  initial: ActiveAnalysis[];
}) {
  const [analyses, setAnalyses] = useState<ActiveAnalysis[]>(initial);

  const poll = useCallback(async () => {
    try {
      const res = await fetch("/api/analyses/active");
      if (res.ok) {
        const data = await res.json();
        setAnalyses(data.analyses);
      }
    } catch {
      // network blip — keep showing last known state
    }
  }, []);

  useEffect(() => {
    if (analyses.length === 0) return;
    const id = setInterval(poll, 4000);
    return () => clearInterval(id);
  }, [analyses.length, poll]);

  if (analyses.length === 0) return null;

  const a = analyses[0];
  const label = a.status === "pending" ? "Queued" : "Analyzing";

  return (
    <Link
      href={`/analyze/${a.owner}/${a.repo}`}
      className="mx-3 mb-1 flex items-center gap-2.5 rounded-lg border border-emerald-800/50 bg-emerald-950/40 px-3 py-2.5 transition-colors hover:border-emerald-600/60 hover:bg-emerald-950/60 group"
    >
      {/* pulsing dot */}
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>

      <div className="flex-1 min-w-0">
        <div className="text-[11px] font-semibold leading-none text-emerald-400 mb-1">
          {label}
        </div>
        <div className="truncate font-mono text-[11px] text-zinc-400">
          {a.owner}/{a.repo}
        </div>
      </div>

      <span className="text-xs text-zinc-600 transition-colors group-hover:text-zinc-300">
        →
      </span>
    </Link>
  );
}
