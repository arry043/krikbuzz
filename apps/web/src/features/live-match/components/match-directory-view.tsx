"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { MatchSummary } from "@krikbuzz/contracts";
import {
  AppHeader,
  Badge,
  BrandLogo,
  Button,
  EmptyState,
  PageContainer,
  SectionHeader,
} from "@krikbuzz/ui";

import { AccountMenu } from "@/features/auth";
import {
  fetchMatchCyclesApi,
  fetchMatchesApi,
  type MatchCycleSummaryItem,
} from "../api/matches.api";

export function MatchDirectoryView() {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [cycles, setCycles] = useState<MatchCycleSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDirectory = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchMatchesApi(signal);
      setMatches(list.matches);
      if (list.matches.length > 0) {
        const cyclesRes = await fetchMatchCyclesApi(list.matches[0]!.id, 10, signal).catch(() => ({
          matchId: list.matches[0]!.id,
          cycles: [],
        }));
        setCycles(cyclesRes.cycles);
      } else {
        setCycles([]);
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : "Unable to load matches.");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadDirectory(controller.signal);
    return () => controller.abort();
  }, [loadDirectory]);

  const completedCycles = cycles.filter((c) => c.status === "completed");

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] px-3 text-sm font-medium text-[var(--kb-ink-secondary)] hover:bg-black/5"
            >
              Home
            </Link>
            <AccountMenu />
          </div>
        }
      />

      <PageContainer className="space-y-6 py-6">
        <SectionHeader
          title="Live & Completed Matches"
          subtitle="Authoritative simulated T20 matches and persisted cycle history."
          accentRule
        />

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading matches">
            <div className="h-32 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
            <div className="h-24 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
          </div>
        ) : error ? (
          <EmptyState
            title="Unable to load match directory"
            description={error}
            action={
              <Button variant="primary" onClick={() => void loadDirectory()}>
                Retry
              </Button>
            }
          />
        ) : (
          <div className="space-y-8">
            <section aria-labelledby="live-matches-heading" className="space-y-3">
              <h2
                id="live-matches-heading"
                className="font-display text-lg font-bold uppercase tracking-wide text-[var(--kb-ink)]"
              >
                Live
              </h2>
              {matches.length === 0 ? (
                <EmptyState
                  title="No live matches"
                  description="No active match is currently running."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {matches.map((m) => (
                    <article
                      key={m.id}
                      className="flex flex-col justify-between gap-4 rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                            {m.format} · Cycle {m.cycleId}
                          </span>
                          <div className="flex items-center gap-2">
                            <Badge tone="neutral">Simulated</Badge>
                            <Badge tone="live">{m.status.toUpperCase()}</Badge>
                          </div>
                        </div>
                        <h3 className="font-display text-xl font-bold text-[var(--kb-ink)]">
                          {m.title}
                        </h3>
                        <p className="font-display text-2xl font-bold tabular-nums text-[var(--kb-pitch)]">
                          {m.battingTeam} {m.score.runs}/{m.score.wickets}{" "}
                          <span className="text-base font-medium text-[var(--kb-ink-secondary)]">
                            ({m.score.overs} ov · Innings {m.innings})
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--kb-rule)] pt-3">
                        <Link
                          href={`/matches/${encodeURIComponent(m.id)}`}
                          className="inline-flex min-h-[40px] items-center rounded-[var(--kb-radius-sm)] bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-pitch-hover)]"
                        >
                          Open Match
                        </Link>
                        <Link
                          href={`/matches/${encodeURIComponent(m.id)}/scorecard`}
                          className="inline-flex min-h-[40px] items-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-medium text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                        >
                          Scorecard
                        </Link>
                        <Link
                          href={`/matches/${encodeURIComponent(m.id)}/commentary`}
                          className="inline-flex min-h-[40px] items-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-medium text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                        >
                          Commentary
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="completed-cycles-heading" className="space-y-3">
              <h2
                id="completed-cycles-heading"
                className="font-display text-lg font-bold uppercase tracking-wide text-[var(--kb-ink)]"
              >
                Completed Cycles
              </h2>
              {completedCycles.length === 0 ? (
                <EmptyState
                  title="No completed cycles yet"
                  description="Completed simulated match cycles will appear here once an innings chase finishes."
                />
              ) : (
                <div className="divide-y divide-[var(--kb-rule)] rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                  {completedCycles.map((c) => (
                    <div
                      key={c.cycleId}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge tone="neutral">Cycle {c.cycleId}</Badge>
                          <span className="text-xs font-semibold text-[var(--kb-pitch)]">
                            {c.resultText ?? "Completed"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-[var(--kb-ink-secondary)]">
                          {c.innings.map((inn) => (
                            <span key={inn.innings}>
                              <strong className="text-[var(--kb-ink)]">{inn.battingTeam}</strong>{" "}
                              {inn.runs}/{inn.wickets} ({inn.overs})
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/matches/demo/scorecard?cycleId=${c.cycleId}`}
                          className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-xs font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                        >
                          Scorecard
                        </Link>
                        <Link
                          href={`/matches/demo/commentary?cycleId=${c.cycleId}`}
                          className="inline-flex min-h-[36px] items-center rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-xs font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                        >
                          Commentary
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </PageContainer>
    </div>
  );
}
