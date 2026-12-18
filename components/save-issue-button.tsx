"use client";

import { useActionState } from "react";
import { Bookmark } from "lucide-react";
import { toggleSavedIssue, type SaveIssueState } from "@/app/(app)/saved-issues-actions";

interface SaveIssueButtonProps {
  owner: string;
  repo: string;
  number: number;
  initialSaved: boolean;
}

export function SaveIssueButton({ owner, repo, number, initialSaved }: SaveIssueButtonProps) {
  const [state, formAction, pending] = useActionState<SaveIssueState, FormData>(toggleSavedIssue, { saved: initialSaved });

  return (
    <form action={formAction} className="shrink-0 text-right">
      <input type="hidden" name="owner" value={owner} />
      <input type="hidden" name="repo" value={repo} />
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="save" value={state.saved ? "0" : "1"} />
      <button
        type="submit"
        disabled={pending}
        aria-pressed={state.saved}
        aria-label={`Save issue #${number}`}
        title={state.saved ? "Saved. Click to remove it." : "Save it, and see in My Contributions if someone else takes it"}
        className={`p-2 rounded-md hover:bg-zinc-800 disabled:opacity-50 ${state.saved ? "text-emerald-400" : "text-zinc-500 hover:text-white"}`}
      >
        <Bookmark className="w-4 h-4" fill={state.saved ? "currentColor" : "none"} />
      </button>
      <p aria-live="polite" className="text-xs text-red-400 max-w-32">
        {state.error}
      </p>
    </form>
  );
}
