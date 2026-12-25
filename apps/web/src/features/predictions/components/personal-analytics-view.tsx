"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Prediction } from "@krikbuzz/contracts";
import {
  AppHeader,
  Badge,
  BrandLogo,
  Button,
  EmptyState,
  PageContainer,
  SectionHeader,
} from "@krikbuzz/ui";

import { AccountMenu, useAuth } from "@/features/auth";
import {
  fetchMyPredictionsApi,
  fetchMyPredictionStatsApi,
  type PersonalPredictionStatsDto,
} from "@/features/live-match/api/predictions.api";

export function PersonalAnalyticsView({ mode }: { mode: "predictions" | "achievements" }) {
  const { isInitializing, isAuthenticated, accessToken } = useAuth();
  const [stats, setStats] = useState<PersonalPredictionStatsDto | null>(null);
  const [history, setHistory] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [st, hist] = await Promise.all([
          fetchMyPredictionStatsApi("demo", accessToken, signal),
          fetchMyPredictionsApi("demo", accessToken, { limit: 50 }, signal),
        ]);
        setStats(st);
        setHistory(hist.predictions);
      } catch (err) {
        if (!signal?.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load personal analytics.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [isInitializing, isAuthenticated, loadData]);

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            <Link
              href="/profile/predictions"
              className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] px-3 text-sm font-medium text-[var(--kb-ink-secondary)] hover:bg-black/5"
            >
              My Predictions
            </Link>
            <Link
              href="/profile/achievements"
              className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] px-3 text-sm font-medium text-[var(--kb-ink-secondary)] hover:bg-black/5"
            >
              Achievements
            </Link>
            <Link
              href="/matches/demo/predictions"
              className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] px-3 text-sm font-medium text-[var(--kb-ink-secondary)] hover:bg-black/5"
            >
              Predict
            </Link>
            <AccountMenu />
          </div>
        }
      />

      <PageContainer className="space-y-6 py-6">
        <SectionHeader
          title={mode === "achievements" ? "Achievements" : "My Predictions & Analytics"}
          subtitle="Persisted prediction accuracy, streaks, and earned badges."
          accentRule
        />

        {isInitializing || loading ? (
          <div className="h-44 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
        ) : !isAuthenticated ? (
          <EmptyState
            title="Sign in required"
            description="Sign in to view your personal prediction history, accuracy, and achievements."
            action={
              <Link
                href={`/login?returnTo=${encodeURIComponent(`/profile/${mode}`)}`}
                className="inline-flex min-h-[40px] items-center rounded-[var(--kb-radius-sm)] bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-white"
              >
                Sign in
              </Link>
            }
          />
        ) : error ? (
          <EmptyState
            title="Unable to load analytics"
            description={error}
            action={
              <Button variant="primary" onClick={() => void loadData()}>
                Retry
              </Button>
            }
          />
        ) : stats ? (
          <div className="space-y-6">
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--kb-ink-secondary)]">
                  Total Points
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--kb-pitch)]">
                  {stats.totalPoints}
                </p>
              </div>
              <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--kb-ink-secondary)]">
                  Accuracy
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--kb-ink)]">
                  {stats.accuracyPercent !== null ? `${stats.accuracyPercent.toFixed(1)}%` : "—"}
                </p>
              </div>
              <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--kb-ink-secondary)]">
                  Current / Best Streak
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--kb-ink)]">
                  {stats.currentStreak} / {stats.longestStreak}
                </p>
              </div>
              <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <p className="text-xs font-semibold uppercase text-[var(--kb-ink-secondary)]">
                  All-Time Rank
                </p>
                <p className="font-display text-2xl font-bold tabular-nums text-[var(--kb-ink)]">
                  {stats.allTimeRank !== null ? `#${stats.allTimeRank}` : "—"}
                </p>
              </div>
            </div>

            {mode === "achievements" ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stats.achievements.map((a) => (
                  <article
                    key={a.id}
                    className={`rounded-[var(--kb-radius-md)] border p-4 space-y-2 ${
                      a.earned
                        ? "border-[var(--kb-pitch)] bg-[var(--kb-wash)]"
                        : "border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[var(--kb-ink)]">
                        {a.name}
                      </h3>
                      <Badge tone={a.earned ? "live" : "neutral"}>
                        {a.earned ? "Earned" : `${a.progress}/${a.target}`}
                      </Badge>
                    </div>
                    <p className="text-sm text-[var(--kb-ink-secondary)]">{a.description}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                <div className="border-b border-[var(--kb-rule)] px-4 py-3">
                  <h2 className="font-display text-base font-bold uppercase tracking-wide text-[var(--kb-ink)]">
                    Prediction History ({history.length})
                  </h2>
                </div>
                {history.length === 0 ? (
                  <div className="p-4 text-sm text-[var(--kb-ink-secondary)]">
                    No predictions submitted yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--kb-rule)] text-sm">
                    {history.map((p) => (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                      >
                        <div>
                          <span className="font-semibold text-[var(--kb-ink)]">
                            Cycle {p.cycleId} · Innings {p.innings}, Over {p.over}
                          </span>
                          <span className="ml-2 text-xs text-[var(--kb-ink-secondary)]">
                            Pick: <strong>{p.bucket}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 tabular-nums">
                          <Badge tone={p.points === 10 ? "live" : "neutral"}>{p.status}</Badge>
                          <span className="font-bold text-[var(--kb-pitch)]">
                            {p.points !== null ? `+${p.points} pts` : "—"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ) : null}
      </PageContainer>
    </div>
  );
}
