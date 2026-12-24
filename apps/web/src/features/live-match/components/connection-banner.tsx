"use client";

import type { LiveFeedStatus } from "@krikbuzz/ui";
import { Button } from "@krikbuzz/ui";
import { Volume2, VolumeX } from "lucide-react";

export interface ConnectionBannerProps {
  feedStatus: LiveFeedStatus;
  lastUpdatedAt: number | null;
  errorMessage: string | null;
  onRetry?: () => void;
  announcementsEnabled?: boolean;
  onToggleAnnouncements?: () => void;
  announcementText?: string;
}

function formatSavedTime(ts: number | null): string {
  if (!ts) return "unknown time";
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "recent checkpoint";
  }
}

export function ConnectionBanner({
  feedStatus,
  lastUpdatedAt,
  errorMessage,
  onRetry,
  announcementsEnabled = true,
  onToggleAnnouncements,
  announcementText,
}: ConnectionBannerProps) {
  let bannerText: string | null = null;
  let toneClass = "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink-secondary)]";

  if (feedStatus === "connecting") {
    bannerText = "Connecting to the match…";
  } else if (feedStatus === "catching_up") {
    bannerText = "Catching up…";
  } else if (feedStatus === "reconnecting") {
    bannerText = "Reconnecting…";
    toneClass = "border-[var(--kb-marker)] bg-[#FFF8F0] text-[var(--kb-amber-ink)]";
  } else if (feedStatus === "delayed") {
    bannerText = `Live feed delayed · Last updated ${formatSavedTime(lastUpdatedAt)}`;
    toneClass = "border-[var(--kb-marker)] bg-[#FFF8F0] text-[var(--kb-amber-ink)]";
  } else if (feedStatus === "offline") {
    bannerText = `You're offline · Showing the last saved score from ${formatSavedTime(lastUpdatedAt)}.`;
    toneClass = "border-[var(--kb-live)] bg-[var(--kb-alert-wash)] text-[var(--kb-live)]";
  } else if (errorMessage) {
    bannerText = "Unable to update the match.";
    toneClass = "border-[var(--kb-live)] bg-[var(--kb-alert-wash)] text-[var(--kb-live)]";
  }

  return (
    <div className="space-y-2">
      {/* Compact screen-reader score announcement region */}
      <div className="sr-only" role="status" aria-live={announcementsEnabled ? "polite" : "off"}>
        {announcementsEnabled ? announcementText : ""}
      </div>

      {bannerText || onToggleAnnouncements ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-[var(--kb-radius-sm)] border px-3 py-2 text-xs font-medium ${toneClass}`}
        >
          <span>{bannerText ?? "Live score announcements active"}</span>
          <div className="flex items-center gap-2">
            {onRetry && (feedStatus === "delayed" || feedStatus === "offline" || errorMessage) ? (
              <Button variant="secondary" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
            {onToggleAnnouncements ? (
              <button
                type="button"
                onClick={onToggleAnnouncements}
                aria-pressed={!announcementsEnabled}
                title={
                  announcementsEnabled
                    ? "Pause live score announcements"
                    : "Resume live score announcements"
                }
                className="inline-flex min-h-[32px] items-center gap-1 rounded-[var(--kb-radius-sm)] px-2 text-xs text-[var(--kb-ink-secondary)] hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)]"
              >
                {announcementsEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause live score announcements</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resume live score announcements</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
