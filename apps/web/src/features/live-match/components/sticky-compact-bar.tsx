"use client";

import { useEffect, useState, type RefObject } from "react";
import type { MatchSummary } from "@krikbuzz/contracts";
import { CompactScoreHeader, type LiveFeedStatus } from "@krikbuzz/ui";

export interface StickyCompactBarProps {
  targetRef: RefObject<HTMLDivElement | null>;
  match: MatchSummary | null;
  feedStatus: LiveFeedStatus;
}

export function StickyCompactBar({ targetRef, match, feedStatus }: StickyCompactBarProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setVisible(!entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [targetRef]);

  if (!visible || !match) {
    return null;
  }

  return (
    <div
      className="fixed inset-x-0 top-0 z-40 border-b border-[var(--kb-pitch-hover)] bg-[var(--kb-pitch)] shadow-sm"
      role="region"
      aria-label="Sticky compact score"
    >
      <div className="mx-auto max-w-[1440px]">
        <CompactScoreHeader
          battingTeam={match.battingTeam}
          runs={match.score.runs}
          wickets={match.score.wickets}
          overs={match.score.overs}
          feedStatus={feedStatus}
        />
      </div>
    </div>
  );
}
