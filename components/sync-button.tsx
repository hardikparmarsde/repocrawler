"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export function SyncButton({ openCount }: { openCount: number }) {
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const router = useRouter();

  async function sync() {
    setSyncing(true);
    setResult(null);
    try {
      const res = await fetch("/api/contributions/sync", { method: "POST" });
      const data = await res.json();
      setResult(`Synced ${data.synced} of ${data.total}`);
      router.refresh();
    } catch {
      setResult("Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {result && <span className="text-xs text-zinc-500">{result}</span>}
      <button
        onClick={sync}
        disabled={syncing}
        className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white border border-zinc-700 hover:border-zinc-500 px-3 py-1.5 rounded-lg disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
        {syncing ? "Syncing…" : `Sync ${openCount} open`}
      </button>
    </div>
  );
}
