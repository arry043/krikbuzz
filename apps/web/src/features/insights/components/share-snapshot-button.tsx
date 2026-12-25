"use client";

import { useState } from "react";
import { Share2, Check, AlertCircle } from "lucide-react";
import { Button } from "@krikbuzz/ui";

export interface ShareSnapshotButtonProps {
  matchId: string;
  cycleId: number;
  seq: number;
  title?: string;
  scoreLabel?: string;
}

export function ShareSnapshotButton({
  matchId,
  cycleId,
  seq,
  title = "Krikbuzz Live",
  scoreLabel,
}: ShareSnapshotButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "shared" | "failed">("idle");

  const handleShare = async () => {
    if (typeof window === "undefined" || seq <= 0) return;
    const url = `${window.location.origin}/matches/${encodeURIComponent(matchId)}?cycle=${cycleId}&seq=${seq}`;
    const text = scoreLabel
      ? `${title} (Simulated) · ${scoreLabel} · Delivery #${seq}`
      : `${title} (Simulated) · Delivery #${seq}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        setStatus("shared");
        setTimeout(() => setStatus("idle"), 3000);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          setStatus("idle");
          return;
        }
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        setStatus("copied");
        setTimeout(() => setStatus("idle"), 3000);
        return;
      } catch {
        setStatus("failed");
        setTimeout(() => setStatus("idle"), 4000);
        return;
      }
    }

    setStatus("failed");
    setTimeout(() => setStatus("idle"), 4000);
  };

  return (
    <div className="inline-flex items-center gap-2">
      <Button
        variant="secondary"
        onClick={() => {
          void handleShare();
        }}
        disabled={seq <= 0}
        className="min-h-[36px] px-3 text-xs"
        aria-label={`Share snapshot at delivery ${seq}`}
      >
        {status === "copied" || status === "shared" ? (
          <Check className="h-3.5 w-3.5 text-[var(--kb-pitch)]" aria-hidden="true" />
        ) : status === "failed" ? (
          <AlertCircle className="h-3.5 w-3.5 text-[var(--kb-live)]" aria-hidden="true" />
        ) : (
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>
          {status === "copied"
            ? "Snapshot link copied"
            : status === "shared"
              ? "Shared"
              : status === "failed"
                ? "Copy failed"
                : "Share snapshot"}
        </span>
      </Button>
    </div>
  );
}
