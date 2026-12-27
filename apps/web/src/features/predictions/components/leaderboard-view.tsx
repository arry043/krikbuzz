"use client";

import { useCallback, useEffect, useState } from "react";
import type { LeaderboardResponse, LeaderboardScope } from "@krikbuzz/contracts";
import { Badge, Button, EmptyState, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import { fetchMatchLeaderboardApi } from "@/features/live-match/api/predictions.api";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";

export function LeaderboardView({ matchId }: { matchId: string }) {
  const { user } = useAuth();
  const leaderboardRevision = useLiveMatchStore((s) => s.leaderboardRevision);
  const [scope, setScope] = useState<LeaderboardScope>("cycle");
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(
    async (signal?: AbortSignal) => {
      setError(null);
      try {
        const res = await fetchMatchLeaderboardApi(matchId, { scope }, signal);
        setData((prev) => {
          if (
            prev &&
            prev.cycleId === res.cycleId &&
            res.revision < prev.revision &&
            scope === "cycle"
          ) {
            return prev;
          }
          return res;
        });
      } catch (err) {
        if (!signal?.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load leaderboard.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [matchId, scope],
  );

  useEffect(() => {
    setLoading(true);
    const controller = new AbortController();
    void loadLeaderboard(controller.signal);
    return () => controller.abort();
  }, [loadLeaderboard]);

  // Live WS revision updates refresh standings automatically
  useEffect(() => {
    if (leaderboardRevision === 0) return;
    const controller = new AbortController();
    void loadLeaderboard(controller.signal);
    return () => controller.abort();
  }, [leaderboardRevision, loadLeaderboard]);

  const myEntry = user ? (data?.leaderboard.find((e) => e.userId === user.id) ?? null) : null;

  return (
    <main id="main-content">
      <PageContainer className="space-y-6 py-6">
        <h1 className="sr-only">Prediction Leaderboard</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeader
            title="Prediction Leaderboard"
            subtitle={
              data
                ? `${scope === "all" ? "All-Time Standings" : `Cycle ${data.cycleId ?? ""} Standings`} · Rev ${data.revision}`
                : "Live over-prediction rankings updated after each completed over."
            }
            accentRule
          />

          <div role="tablist" aria-label="Leaderboard scope" className="flex gap-2">
            {(
              [
                { value: "cycle", label: "Current Match" },
                { value: "all", label: "All Time" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={scope === tab.value}
                onClick={() => setScope(tab.value)}
                className={`min-h-[40px] rounded-[var(--kb-radius-sm)] border px-4 text-sm font-semibold transition-colors ${
                  scope === tab.value
                    ? "border-[var(--kb-pitch)] bg-[var(--kb-pitch)] text-white"
                    : "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {myEntry ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--kb-radius-md)] border border-[var(--kb-pitch)] bg-[var(--kb-wash)] px-4 py-3">
            <div className="text-sm font-semibold text-[var(--kb-pitch)]">
              Your Rank: #{myEntry.rank} · {myEntry.name}
            </div>
            <div className="flex items-center gap-3 text-xs font-medium tabular-nums text-[var(--kb-ink)]">
              <span>{myEntry.points} pts</span>
              <span>{myEntry.exact} exact</span>
              <span>{myEntry.close} close</span>
              <span>Streak {myEntry.streak}</span>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="h-48 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
        ) : error ? (
          <EmptyState
            title="Unable to load leaderboard"
            description={error}
            action={
              <Button variant="primary" onClick={() => void loadLeaderboard()}>
                Retry
              </Button>
            }
          />
        ) : !data || data.leaderboard.length === 0 ? (
          <EmptyState
            title="No standings yet"
            description="Submit an over prediction before the next over starts to join the leaderboard."
          />
        ) : (
          <div className="overflow-x-auto rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--kb-rule)] bg-[var(--kb-paper)] text-xs font-semibold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                  <th scope="col" className="px-4 py-2.5">
                    Rank
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Fan
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Pts
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Exact
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Close
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Miss
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Streak
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kb-rule)]">
                {data.leaderboard.map((row) => {
                  const isMe = user?.id === row.userId;
                  const initials = row.name
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() ?? "")
                    .join("");
                  const rankBadgeClass =
                    row.rank === 1
                      ? "border-[#D4AF37]/50 bg-[#FFF8DC] text-[#7A5C00]"
                      : row.rank === 2
                        ? "border-[#94A3B8]/50 bg-[#F1F5F9] text-[#334155]"
                        : row.rank === 3
                          ? "border-[#CD7F32]/50 bg-[#FDF2E9] text-[#7C3F0E]"
                          : "border-[var(--kb-rule)] bg-[var(--kb-paper)] text-[var(--kb-pitch)]";
                  return (
                    <tr key={row.userId} className={isMe ? "bg-[var(--kb-wash)]" : ""}>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex min-w-[34px] items-center justify-center rounded border px-2 py-0.5 font-display text-sm font-bold tabular-nums ${rankBadgeClass}`}
                        >
                          #{row.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--kb-ink)]">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--kb-pitch)] text-[11px] font-bold text-white"
                          >
                            {initials || "?"}
                          </span>
                          <span>{row.name}</span>
                          {isMe ? (
                            <Badge tone="neutral" className="ml-1">
                              You
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{row.points}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{row.exact}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{row.close}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{row.misses}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.streak > 0 ? `${row.streak}🔥` : "0"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PageContainer>
    </main>
  );
}
