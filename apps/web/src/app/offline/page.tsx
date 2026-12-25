"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button, StatusIndicator } from "@krikbuzz/ui";

import {
  readMatchCheckpoint,
  type MatchCheckpoint,
} from "@/features/live-match/storage/match-checkpoint";

export default function OfflinePage() {
  const [checkpoint, setCheckpoint] = useState<MatchCheckpoint | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void readMatchCheckpoint("demo").then((cp) => {
      if (!active) return;
      setCheckpoint(cp);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kb-rule)] pb-4">
        <div>
          <p className="kb-type-label text-[var(--kb-secondary)]">Krikbuzz Live · Offline Mode</p>
          <h1 className="font-[family-name:var(--kb-font-display)] text-3xl font-bold tracking-tight text-[var(--kb-ink)]">
            {checkpoint ? checkpoint.match.title : "Offline — Saved Match State"}
          </h1>
        </div>
        <StatusIndicator tone="warning" label="Offline" />
      </div>

      {!loaded ? (
        <div className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6 text-sm text-[var(--kb-secondary)]">
          Checking local IndexedDB match snapshot…
        </div>
      ) : !checkpoint ? (
        <div className="space-y-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6">
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 text-[var(--kb-secondary)]" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--kb-ink)]">
                No saved match is available yet.
              </h2>
              <p className="text-sm text-[var(--kb-secondary)]">
                Connect to the internet to load your first match. Once opened online, Krikbuzz Live
                saves a read-only public snapshot for offline viewing.
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              window.location.reload();
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry connection</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3 rounded border border-[var(--kb-rule)] border-l-4 border-l-[var(--kb-marker)] bg-[var(--kb-sheet)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--kb-secondary)]">
              <span className="font-semibold uppercase tracking-wide text-[var(--kb-ink)]">
                Showing saved match data (read-only)
              </span>
              <span>
                Last saved: {new Date(checkpoint.updatedAt).toLocaleTimeString()} · Saved through
                delivery #{checkpoint.lastSeq}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--kb-secondary)]">
                  {checkpoint.match.battingTeam} vs {checkpoint.match.bowlingTeam} · Cycle{" "}
                  {checkpoint.cycleId}
                </p>
                <p className="kb-tabular font-[family-name:var(--kb-font-display)] text-4xl font-bold text-[var(--kb-ink)]">
                  {checkpoint.match.score.runs}/{checkpoint.match.score.wickets}{" "}
                  <span className="text-xl font-medium text-[var(--kb-secondary)]">
                    ({checkpoint.match.score.overs} ov)
                  </span>
                </p>
              </div>
              <div className="text-right text-xs text-[var(--kb-secondary)]">
                <p>Striker: {checkpoint.match.striker}</p>
                <p>Bowler: {checkpoint.match.bowler}</p>
              </div>
            </div>

            <p className="rounded bg-[var(--kb-paper)] px-3 py-2 text-xs text-[var(--kb-secondary)]">
              Predictions, chat posting, and Ask the Match require a live connection and are
              disabled while offline.
            </p>
          </div>

          <div className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--kb-ink)]">
              Recent Saved Deliveries
            </h2>
            {checkpoint.recentBalls.length === 0 ? (
              <p className="text-sm text-[var(--kb-secondary)]">No saved deliveries recorded.</p>
            ) : (
              <ul className="divide-y divide-[var(--kb-rule)]">
                {checkpoint.recentBalls.slice(0, 12).map((ball) => (
                  <li key={ball.seq} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-mono text-xs text-[var(--kb-secondary)]">
                      #{ball.seq} · {ball.innings}.{ball.over}.{ball.ball}
                    </span>
                    <span className="text-[var(--kb-ink)]">
                      {ball.striker} vs {ball.bowler}
                    </span>
                    <span className="kb-tabular font-semibold text-[var(--kb-ink)]">
                      {ball.dismissal ? "W" : ball.runs}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              onClick={() => {
                window.location.href = "/matches/demo";
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Reconnect &amp; open live match</span>
            </Button>
            <Link
              href="/matches/demo/scorecard"
              className="inline-flex min-h-[44px] items-center rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-4 text-sm font-medium text-[var(--kb-ink)] hover:bg-[var(--kb-wash)]"
            >
              View saved match route
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
