"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { Badge, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { PredictionWidget } from "./prediction-widget";

export function PredictionsPageView({ matchId }: { matchId: string }) {
  const match = useLiveMatchStore((s) => s.match);

  return (
    <main id="main-content">
      <PageContainer className="space-y-6 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeader
            title="Next-Over Predictions"
            subtitle="Pick the run range before the first delivery locks the over."
            accentRule
          />
          {match ? (
            <div className="flex items-center gap-2 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3 py-2 text-xs">
              <Badge tone="live">Live</Badge>
              <span className="kb-tabular font-bold text-[var(--kb-ink)]">
                {match.battingTeam} {match.score.runs}/{match.score.wickets} ({match.score.overs}{" "}
                ov)
              </span>
            </div>
          ) : null}
        </div>
        <h1 className="sr-only">Over Predictions</h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <PredictionWidget matchId={matchId} />
          </div>
          <aside className="space-y-4 lg:col-span-5">
            <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-2.5">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                How Scoring Works
              </h2>
              <ul className="space-y-1.5 text-sm text-[var(--kb-ink)]">
                <li className="flex items-center justify-between">
                  <span>Exact run range</span>
                  <span className="kb-tabular font-bold text-[var(--kb-pitch)]">+10 pts</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Adjacent range</span>
                  <span className="kb-tabular font-bold text-[var(--kb-ink)]">+3 pts</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Other outcome</span>
                  <span className="kb-tabular text-[var(--kb-secondary)]">+0 pts</span>
                </li>
              </ul>
              <p className="border-t border-[var(--kb-rule)] pt-2 text-xs text-[var(--kb-secondary)]">
                Includes extras. Locks automatically on the first delivery of the over.
              </p>
            </div>

            <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--kb-marker)]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                  Standings &amp; History
                </h2>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href={`/matches/${encodeURIComponent(matchId)}/leaderboard`}
                  className="inline-flex min-h-[40px] items-center justify-between rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                >
                  <span>View Prediction Leaderboard</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  href="/profile/predictions"
                  className="inline-flex min-h-[40px] items-center justify-between rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                >
                  <span>My Prediction History</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </PageContainer>
    </main>
  );
}
