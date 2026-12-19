"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Loader2 } from "lucide-react";
import { toggleSavedIssue, type SaveIssueState } from "@/app/(app)/saved-issues-actions";

/**
 * What was saved or removed since the page was loaded. Going back shows a kept copy of the page, which
 * would have the old state. Refreshing it instead is slow: it asks GitHub about every issue again.
 * Only written in the browser, so users never share it.
 */
const changedHere = new Map<string, boolean>();

interface SaveIssueButtonProps {
  owner: string;
  repo: string;
  number: number;
  initialSaved: boolean;
  /** True on the saved list: a removed issue must disappear from it, and it needs no link to itself. */
  inSavedList?: boolean;
}

export function SaveIssueButton({ owner, repo, number, initialSaved, inSavedList }: SaveIssueButtonProps) {
  const router = useRouter();
  const key = `${owner}/${repo}#${number}`;
  const [state, formAction, pending] = useActionState<SaveIssueState, FormData>(
    async (prev, formData) => {
      const next = await toggleSavedIssue(prev, formData);
      if (next.changed) changedHere.set(key, next.saved);
      return next;
    },
    { saved: inSavedList ? initialSaved : (changedHere.get(key) ?? initialSaved) },
  );

  useEffect(() => {
    if (inSavedList && state.changed) router.refresh();
  }, [inSavedList, state, router]);

  return (
    <form action={formAction} className="shrink-0 flex flex-col items-end">
      <input type="hidden" name="owner" value={owner} />
      <input type="hidden" name="repo" value={repo} />
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="save" value={state.saved ? "0" : "1"} />
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        aria-pressed={state.saved}
        aria-label={`Save issue #${number}`}
        title={state.saved ? "Saved. Click to remove it." : "Save it, and see in My Contributions if someone else takes it"}
        className={`p-2 rounded-md hover:bg-zinc-800 ${state.saved || pending ? "text-emerald-400" : "text-zinc-500 hover:text-white"}`}
      >
        {pending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Bookmark className="w-4 h-4" fill={state.saved ? "currentColor" : "none"} />
        )}
      </button>
      {!inSavedList && state.saved && !pending && (
        <Link href="/contributions#saved-issues" className="text-xs text-emerald-400 hover:underline whitespace-nowrap">
          View saved
        </Link>
      )}
      <p aria-live="polite" className="text-xs text-right text-red-400 max-w-32">
        {state.error}
      </p>
    </form>
  );
}
