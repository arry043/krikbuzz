"use client";

import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { ApiClientError } from "@/services/api/errors";

export interface AuthErrorProps {
  error: unknown;
  onCountdownEnd?: () => void;
}

export function useRateLimitCountdown(error: unknown): number {
  const initialSeconds =
    error instanceof ApiClientError && error.statusCode === 429
      ? (error.retryAfterSeconds ?? 30)
      : 0;

  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    setSecondsLeft(initialSeconds);
  }, [initialSeconds, error]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  return secondsLeft;
}

export function AuthError({ error }: AuthErrorProps) {
  const secondsLeft = useRateLimitCountdown(error);

  if (!error) return null;

  let message = "Something went wrong. Please try again.";
  let requestId: string | undefined;

  if (error instanceof ApiClientError) {
    message = error.message;
    requestId = error.requestId;
  } else if (error instanceof Error) {
    message = error.message;
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-[6px] border border-[var(--kb-live)] bg-[var(--kb-paper)] px-3.5 py-3 text-sm text-[var(--kb-ink)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--kb-live)]" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold text-[var(--kb-live)]">{message}</p>
          {secondsLeft > 0 ? (
            <p className="text-xs text-[var(--kb-secondary)]">
              You can try again in <span className="kb-tabular font-semibold">{secondsLeft}s</span>.
            </p>
          ) : null}
          {requestId ? (
            <p className="font-mono text-xs text-[var(--kb-secondary)]">Ref: {requestId}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
