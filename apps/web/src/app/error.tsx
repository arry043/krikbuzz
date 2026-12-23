"use client";

import { AlertTriangle } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="w-full space-y-4 rounded-xl border border-kb-border bg-kb-surface p-8">
        <AlertTriangle className="mx-auto h-10 w-10 text-kb-live" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-kb-text">Something went wrong</h1>
        <p className="text-sm text-kb-muted">
          An unexpected error occurred while rendering this view. Please try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-kb-primary px-6 text-sm font-semibold text-kb-canvas"
        >
          Retry
        </button>
      </div>
    </main>
  );
}
