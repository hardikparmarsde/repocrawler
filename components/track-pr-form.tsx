"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { trackPr, type TrackPrState } from "@/app/(app)/contributions/actions";

export function TrackPrForm() {
  const [state, formAction, pending] = useActionState<TrackPrState, FormData>(trackPr, null);

  return (
    <form action={formAction} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 mb-8">
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <label htmlFor="prUrl" className="text-xs font-medium text-zinc-400 mb-1 block">
            Track a PR you opened
          </label>
          <input
            id="prUrl"
            name="prUrl"
            type="url"
            placeholder="https://github.com/owner/repo/pull/123"
            required
            className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded text-sm font-medium shrink-0 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {pending ? "Checking…" : "Track"}
        </button>
      </div>
      <p
        aria-live="polite"
        className={`text-xs mt-2 min-h-4 ${state?.ok ? "text-emerald-400" : "text-red-400"}`}
      >
        {state?.message}
      </p>
    </form>
  );
}
