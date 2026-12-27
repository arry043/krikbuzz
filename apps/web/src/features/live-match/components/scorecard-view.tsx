"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { PartnershipsResponse, ScorecardResponse } from "@krikbuzz/contracts";
import { Button, EmptyState, PageContainer, SectionHeader } from "@krikbuzz/ui";

import {
  fetchMatchCyclesApi,
  fetchMatchPartnershipsApi,
  fetchMatchScorecardApi,
  type MatchCycleSummaryItem,
} from "../api/matches.api";
import { useLiveMatchStore } from "../stores/live-match.store";
import { InningsSummaryCard } from "./innings-summary-card";

export function ScorecardView({ matchId }: { matchId: string }) {
  const searchParams = useSearchParams();
  const queryCycle = searchParams.get("cycleId");
  const initialCycleId = queryCycle && /^\d+$/.test(queryCycle) ? Number(queryCycle) : undefined;

  const liveMatch = useLiveMatchStore((s) => s.match);
  const liveSeq = useLiveMatchStore((s) => s.appliedSeq);

  const [selectedCycleId, setSelectedCycleId] = useState<number | undefined>(initialCycleId);
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(1);
  const [inningsManuallyChosen, setInningsManuallyChosen] = useState(false);

  const [cycles, setCycles] = useState<MatchCycleSummaryItem[]>([]);
  const [scorecard, setScorecard] = useState<ScorecardResponse | null>(null);
  const [partnerships, setPartnerships] = useState<PartnershipsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchMatchCyclesApi(matchId, 20, controller.signal)
      .then((res) => setCycles(res.cycles))
      .catch(() => {});
    return () => controller.abort();
  }, [matchId]);

  const loadScorecard = useCallback(
    async (signal?: AbortSignal) => {
      setError(null);
      try {
        const [sc, pt] = await Promise.all([
          fetchMatchScorecardApi(matchId, selectedCycleId, signal),
          fetchMatchPartnershipsApi(matchId, selectedCycleId, selectedInnings, signal).catch(
            () => null,
          ),
        ]);
        if (signal?.aborted) return;
        setScorecard((prev) => {
          if (prev && sc.cycleId === prev.cycleId && sc.lastSeq < prev.lastSeq) {
            return prev;
          }
          return sc;
        });
        setPartnerships(pt);
        if (!inningsManuallyChosen && sc.innings.length > 0) {
          const latestInn = sc.innings[sc.innings.length - 1]!.innings;
          setSelectedInnings(latestInn);
        }
      } catch (err) {
        if (!signal?.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load scorecard.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [matchId, selectedCycleId, selectedInnings, inningsManuallyChosen],
  );

  useEffect(() => {
    setLoading(true);
    const controller = new AbortController();
    void loadScorecard(controller.signal);
    return () => controller.abort();
  }, [loadScorecard]);

  // Refresh active live cycle scorecard gently on wicket/over boundaries without disturbing historical view
  useEffect(() => {
    const isViewingLive =
      selectedCycleId === undefined ||
      (liveMatch !== null && selectedCycleId === liveMatch.cycleId);
    if (!isViewingLive || liveSeq === 0) return;
    if (liveSeq % 3 !== 0) return;
    const controller = new AbortController();
    void loadScorecard(controller.signal);
    return () => controller.abort();
  }, [liveSeq, selectedCycleId, liveMatch, loadScorecard]);

  const activeInningsCard = scorecard?.innings.find((i) => i.innings === selectedInnings) ?? null;
  const activePartnerships =
    partnerships &&
    partnerships.innings === selectedInnings &&
    (selectedCycleId === undefined || partnerships.cycleId === selectedCycleId)
      ? partnerships.partnerships
      : [];

  return (
    <PageContainer>
      <main id="main-content" tabIndex={-1} className="space-y-6 py-6 focus:outline-none">
        <h1 className="sr-only">Complete Scorecard</h1>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeader
            title="Complete Scorecard"
            subtitle={
              scorecard
                ? `Cycle ${scorecard.cycleId} · Snapshot through seq ${scorecard.lastSeq}`
                : "Persisted batting, bowling, extras, partnerships, and fall of wickets."
            }
            accentRule
          />

          <div className="flex flex-wrap items-center gap-2">
            {cycles.length > 0 ? (
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--kb-ink-secondary)]">
                <span>Match Cycle</span>
                <select
                  aria-label="Select match cycle"
                  value={selectedCycleId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedCycleId(val ? Number(val) : undefined);
                    setInningsManuallyChosen(false);
                  }}
                  className="min-h-[38px] rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2.5 text-sm text-[var(--kb-ink)]"
                >
                  <option value="">Current Live Cycle</option>
                  {cycles.map((c) => (
                    <option key={c.cycleId} value={c.cycleId}>
                      Cycle {c.cycleId} ({c.status === "completed" ? "Completed" : "Live"})
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {selectedCycleId !== undefined && liveMatch && selectedCycleId !== liveMatch.cycleId ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setSelectedCycleId(undefined);
                  setInningsManuallyChosen(false);
                }}
              >
                Return to Live
              </Button>
            ) : null}
          </div>
        </div>

        {/* Innings Selector */}
        <div role="tablist" aria-label="Innings selector" className="flex flex-wrap gap-2">
          {([1, 2] as const).map((innNo) => {
            const innData = scorecard?.innings.find((i) => i.innings === innNo);
            const isSelected = selectedInnings === innNo;
            return (
              <button
                key={innNo}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedInnings(innNo);
                  setInningsManuallyChosen(true);
                }}
                className={`min-h-[44px] rounded-[var(--kb-radius-sm)] border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)] ${
                  isSelected
                    ? "border-[var(--kb-pitch)] bg-[var(--kb-pitch)] text-white"
                    : "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                }`}
              >
                {innNo === 1 ? "1st Innings" : "2nd Innings"}
                {innData ? ` · ${innData.team} ${innData.score.runs}/${innData.score.wickets}` : ""}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-56 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
            <div className="h-44 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
          </div>
        ) : error ? (
          <EmptyState
            title="Unable to load scorecard"
            description={error}
            action={
              <Button variant="primary" onClick={() => void loadScorecard()}>
                Retry
              </Button>
            }
          />
        ) : !activeInningsCard ? (
          <EmptyState
            title={selectedInnings === 2 ? "Second innings hasn’t started." : "Innings unavailable"}
            description="Batting and bowling records will appear once the innings begins."
          />
        ) : (
          <div className="space-y-6">
            {/* Innings Total Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-4 py-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--kb-ink)]">
                  {activeInningsCard.team} Innings
                </h2>
                <p className="text-xs text-[var(--kb-ink-secondary)]">
                  CRR{" "}
                  {activeInningsCard.score.runRate !== null
                    ? activeInningsCard.score.runRate.toFixed(2)
                    : "—"}
                </p>
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[var(--kb-pitch)]">
                {activeInningsCard.score.runs}/{activeInningsCard.score.wickets}{" "}
                <span className="text-base font-medium text-[var(--kb-ink-secondary)]">
                  ({activeInningsCard.score.overs} ov)
                </span>
              </div>
            </div>

            {scorecard &&
            (activeInningsCard.innings === 1 && liveMatch && liveMatch.innings === 2
              ? true
              : cycles.find((c) => c.cycleId === scorecard.cycleId)?.status === "completed") ? (
              <InningsSummaryCard
                matchId={matchId}
                cycleId={scorecard.cycleId}
                innings={activeInningsCard.innings}
                teamName={activeInningsCard.team}
              />
            ) : null}

            {/* Batting Scorecard Table */}
            <section
              aria-labelledby="batting-table-heading"
              className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
            >
              <div className="border-b border-[var(--kb-rule)] px-4 py-3">
                <h3
                  id="batting-table-heading"
                  className="font-display text-base font-bold uppercase tracking-wide text-[var(--kb-ink)]"
                >
                  Batting
                </h3>
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label="Batting scorecard table"
                className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)]"
              >
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--kb-rule)] bg-[var(--kb-paper)] text-xs font-semibold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                      <th scope="col" className="px-4 py-2.5">
                        Batter
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Dismissal
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        R
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        B
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        4s
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        6s
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        SR
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kb-rule)]">
                    {activeInningsCard.batting.map((b) => (
                      <tr key={b.player}>
                        <td className="px-4 py-2.5 font-semibold text-[var(--kb-ink)]">
                          {b.player}
                          {b.onStrike ? (
                            <span className="ml-1.5 text-[var(--kb-marker)]" aria-label="On strike">
                              *
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[var(--kb-ink-secondary)]">
                          {b.isOut ? (b.dismissalText ?? "out") : "not out"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">{b.runs}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{b.balls}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{b.fours}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{b.sixes}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {b.strikeRate !== null ? b.strikeRate.toFixed(1) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--kb-rule)] bg-[var(--kb-paper)] px-4 py-3 text-xs text-[var(--kb-ink-secondary)]">
                <span>
                  <strong className="text-[var(--kb-ink)]">
                    Extras {activeInningsCard.extras.total}
                  </strong>{" "}
                  (b {activeInningsCard.extras.byes}, lb {activeInningsCard.extras.legByes}, w{" "}
                  {activeInningsCard.extras.wides}, nb {activeInningsCard.extras.noBalls})
                </span>
                {activeInningsCard.yetToBat.length > 0 ? (
                  <span>
                    <strong className="text-[var(--kb-ink)]">Yet to bat:</strong>{" "}
                    {activeInningsCard.yetToBat.join(", ")}
                  </span>
                ) : null}
              </div>
            </section>

            {/* Bowling Scorecard Table */}
            <section
              aria-labelledby="bowling-table-heading"
              className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
            >
              <div className="border-b border-[var(--kb-rule)] px-4 py-3">
                <h3
                  id="bowling-table-heading"
                  className="font-display text-base font-bold uppercase tracking-wide text-[var(--kb-ink)]"
                >
                  Bowling
                </h3>
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label="Bowling scorecard table"
                className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)]"
              >
                <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--kb-rule)] bg-[var(--kb-paper)] text-xs font-semibold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                      <th scope="col" className="px-4 py-2.5">
                        Bowler
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        O
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        M
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        R
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        W
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        Econ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kb-rule)]">
                    {activeInningsCard.bowling.map((bw) => (
                      <tr key={bw.player}>
                        <td className="px-4 py-2.5 font-semibold text-[var(--kb-ink)]">
                          {bw.player}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{bw.overs}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{bw.maidens}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{bw.runs}</td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                          {bw.wickets}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {bw.economy !== null ? bw.economy.toFixed(2) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Partnerships & Fall of Wickets */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section
                aria-labelledby="partnerships-heading"
                className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
              >
                <h3
                  id="partnerships-heading"
                  className="mb-3 font-display text-base font-bold uppercase tracking-wide text-[var(--kb-ink)]"
                >
                  Partnerships
                </h3>
                {activePartnerships.length === 0 ? (
                  <p className="text-sm text-[var(--kb-ink-secondary)]">
                    No partnership records yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {activePartnerships.map((p, idx) => (
                      <li
                        key={`${p.batters[0]}-${p.batters[1]}-${p.startSeq}-${idx}`}
                        className="space-y-1 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--kb-ink)]">
                            {p.batters[0]} &amp; {p.batters[1]}
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--kb-pitch)]">
                            {p.runs} runs ({p.balls}b)
                            {p.endSeq === null ? " · active" : ""}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                aria-labelledby="fow-heading"
                className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
              >
                <h3
                  id="fow-heading"
                  className="mb-3 font-display text-base font-bold uppercase tracking-wide text-[var(--kb-ink)]"
                >
                  Fall of Wickets
                </h3>
                {activeInningsCard.fallOfWickets.length === 0 ? (
                  <p className="text-sm text-[var(--kb-ink-secondary)]">No wickets fallen yet.</p>
                ) : (
                  <ul className="divide-y divide-[var(--kb-rule)] text-sm">
                    {activeInningsCard.fallOfWickets.map((fow) => (
                      <li
                        key={`${fow.wicketNumber}-${fow.seq}`}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <div>
                          <span className="font-bold tabular-nums text-[var(--kb-live)]">
                            {fow.wicketNumber}-{fow.runs}
                          </span>{" "}
                          <span className="font-semibold text-[var(--kb-ink)]">{fow.batter}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[var(--kb-ink-secondary)]">
                          <span className="tabular-nums">{fow.overs} ov</span>
                          <Link
                            href={`/matches/${encodeURIComponent(matchId)}/commentary?cycleId=${scorecard!.cycleId}&seq=${fow.seq}`}
                            className="font-semibold text-[var(--kb-link)] hover:underline"
                          >
                            Ball #{fow.seq}
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </PageContainer>
  );
}
