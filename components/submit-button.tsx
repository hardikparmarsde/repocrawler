"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

interface SubmitButtonProps {
  children: ReactNode;
  pendingLabel: string;
  icon?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Submit button that says what it is doing. The spinner waits 300 ms, so quick answers never flash one. */
export function SubmitButton({ children, pendingLabel, icon, disabled, className = "" }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={`inline-flex items-center justify-center gap-1.5 disabled:cursor-not-allowed ${className}`}
    >
      {pending ? <Loader2 aria-hidden className="spinner-late w-3.5 h-3.5" /> : icon}
      {pending ? pendingLabel : children}
    </button>
  );
}
