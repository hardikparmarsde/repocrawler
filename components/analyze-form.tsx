"use client";

import { useActionState, useRef, useState } from "react";
import { Search } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";

export type AnalyzeFormState = { error: string } | null;

const EXAMPLES = ["facebook/react", "microsoft/vscode", "supabase/supabase"];

interface AnalyzeFormProps {
  action: (prev: AnalyzeFormState, formData: FormData) => Promise<AnalyzeFormState>;
  disabled: boolean;
}

export function AnalyzeForm({ action, disabled }: AnalyzeFormProps) {
  const [state, formAction] = useActionState(action, null);
  // Controlled, so an error never clears what was typed.
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);

  return (
    <form action={formAction} className="mb-4">
      <div className="bg-zinc-900 border border-zinc-800 focus-within:border-zinc-600 rounded-xl p-2 flex items-center gap-2">
        <Search aria-hidden className="w-5 h-5 text-zinc-500 ml-3 shrink-0" />
        <input
          ref={input}
          name="repoUrl"
          type="text"
          aria-label="GitHub repository"
          aria-describedby="repo-error"
          aria-invalid={state ? true : undefined}
          placeholder="github.com/vercel/next.js"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          autoFocus
          disabled={disabled}
          className="flex-1 min-w-0 bg-transparent outline-none text-sm py-2.5 disabled:text-zinc-600 disabled:cursor-not-allowed"
        />
        <SubmitButton
          pendingLabel="Analyzing…"
          disabled={disabled}
          className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-400 text-white px-5 py-2.5 rounded-lg text-sm font-medium"
        >
          Analyze →
        </SubmitButton>
      </div>
      <p id="repo-error" role="alert" className="text-sm text-red-300 mt-2 empty:hidden">
        {state?.error}
      </p>
      <div className="text-xs text-zinc-500 mt-3 flex flex-wrap items-center justify-center gap-2">
        Try:
        {EXAMPLES.map((name) => (
          <button
            key={name}
            type="button"
            disabled={disabled}
            onClick={() => {
              setValue(name);
              input.current?.focus();
            }}
            className="mono px-2 py-1 rounded-md border border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600"
          >
            {name}
          </button>
        ))}
      </div>
    </form>
  );
}
