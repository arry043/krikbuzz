"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, History, Radio, Target } from "lucide-react";
import { Button, SectionHeader, StatusIndicator } from "@krikbuzz/ui";

import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import {
  fetchHistoricalSnapshot,
  fetchMatchCycles,
  fetchMatchInsights,
  fetchReplayHistory,
  type CycleSummaryItem,
  type HistoricalSnapshotPayload,
  type MatchInsightsPayload,
  type ReplayAttemptItem,
} from "../insights.api";
import { ShareSnapshotButton } from "./share-snapshot-button";

export function InsightsView({ matchId }: { matchId: string }) {
  const liveMatch = useLiveMatchStore((s) => s.match);

  const [cycles, setCycles] = useState<CycleSummaryItem[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState<number | undefined>(undefined);
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(1);
  const [attempts, setAttempts] = useState<ReplayAttemptItem[]>([]);
  const [selectedSeq, setSelectedSeq] = useState<number | null>(null);
  const [historicalSnapshot, setHistoricalSnapshot] = useState<HistoricalSnapshotPayload | null>(
    null,
  );
  const [insights, setInsights] = useState<MatchInsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showTables, setShowTables] = useState(true);

  const reqGenRef = useRef(0);

  const isHistoricalMode = selectedSeq !== null;

  const loadBase = useCallback(
    async (cycleId?: number, innings?: 1 | 2) => {
      const gen = ++reqGenRef.current;
      setLoading(true);
      setError(null);
      try {
        const [cyclesRes, historyRes, insightsRes] = await Promise.all([
          fetchMatchCycles(matchId),
          fetchReplayHistory(matchId, { cycleId, innings, limit: 300 }),
          fetchMatchInsights(matchId, { cycleId, innings }),
        ]);
        if (gen !== reqGenRef.current) return;
        setCycles(cyclesRes.cycles);
        setSelectedCycleId(historyRes.cycleId);
        setSelectedInnings(insightsRes.innings);
        setAttempts(historyRes.attempts);
        setInsights(insightsRes);
        setLoading(false);
      } catch (err) {
        if (gen !== reqGenRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load match insights.");
        setLoading(false);
      }
    },
    [matchId],
  );

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  const enterReplayAtSeq = useCallback(
    async (seq: number) => {
      const cycleToUse = selectedCycleId ?? liveMatch?.cycleId ?? 1;
      const gen = ++reqGenRef.current;
      setSelectedSeq(seq);
      try {
        const [snap, boundedInsights] = await Promise.all([
          fetchHistoricalSnapshot(matchId, cycleToUse, seq),
          fetchMatchInsights(matchId, { cycleId: cycleToUse, seq }),
        ]);
        if (gen !== reqGenRef.current) return;
        setHistoricalSnapshot(snap);
        setInsights(boundedInsights);
        setSelectedInnings(snap.innings);
      } catch (err) {
        if (gen !== reqGenRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load historical snapshot.");
      }
    },
    [liveMatch?.cycleId, matchId, selectedCycleId],
  );

  const returnToLive = useCallback(() => {
    setSelectedSeq(null);
    setHistoricalSnapshot(null);
    void loadBase(liveMatch?.cycleId, liveMatch?.innings);
  }, [liveMatch?.cycleId, liveMatch?.innings, loadBase]);

  const currentAttemptIndex = useMemo(() => {
    if (selectedSeq === null) return attempts.length - 1;
    return attempts.findIndex((a) => a.seq === selectedSeq);
  }, [attempts, selectedSeq]);

  const activeAttempt =
    currentAttemptIndex >= 0 ? attempts[currentAttemptIndex] : attempts[attempts.length - 1];

  const manhattanMaxRuns = useMemo(() => {
    const vals = insights?.analytics.manhattan.map((m) => m.runs) ?? [10];
    return Math.max(12, ...vals);
  }, [insights]);

  const wormMaxRuns = useMemo(() => {
    const vals = insights?.analytics.worm.map((w) => w.cumulativeRuns) ?? [10];
    return Math.max(20, ...vals);
  }, [insights]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-[1440px] min-w-0 space-y-6 overflow-x-clip px-4 py-6 focus:outline-none sm:px-6"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kb-rule)] pb-4">
        <div>
          <p className="kb-type-label text-[var(--kb-secondary)]">
            Match Insights · Deterministic Ledger Analytics
          </p>
          <h1 className="font-[family-name:var(--kb-font-display)] text-2xl font-bold tracking-tight text-[var(--kb-ink)]">
            {isHistoricalMode
              ? `Historical Replay · Ball #${selectedSeq}`
              : "Analytics, Replay & Turning Points"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHistoricalMode ? (
            <>
              <StatusIndicator tone="warning" label={`Replay · #${selectedSeq}`} />
              <Button
                variant="primary"
                onClick={returnToLive}
                className="min-h-[36px] px-3 text-xs"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Return to Live</span>
              </Button>
            </>
          ) : (
            <StatusIndicator
              tone="positive"
              label="Live · Simulated"
              detail={liveMatch ? `#${liveMatch.lastSeq}` : undefined}
            />
          )}

          <ShareSnapshotButton
            matchId={matchId}
            cycleId={selectedCycleId ?? liveMatch?.cycleId ?? 1}
            seq={selectedSeq ?? insights?.lastSeq ?? liveMatch?.lastSeq ?? 0}
            title={historicalSnapshot?.title ?? liveMatch?.title ?? "Krikbuzz Live"}
            scoreLabel={
              historicalSnapshot
                ? `${historicalSnapshot.score.runs}/${historicalSnapshot.score.wickets} (${historicalSnapshot.score.overs})`
                : liveMatch
                  ? `${liveMatch.score.runs}/${liveMatch.score.wickets} (${liveMatch.score.overs})`
                  : undefined
            }
          />
        </div>
      </div>

      {/* Cycle / Innings / Table Controls */}
      <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-3 text-sm">
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--kb-secondary)]">
          <span>Cycle</span>
          <select
            aria-label="Select match cycle"
            value={selectedCycleId ?? ""}
            onChange={(e) => {
              const nextCycle = Number(e.target.value);
              setSelectedSeq(null);
              setHistoricalSnapshot(null);
              void loadBase(nextCycle, 1);
            }}
            className="min-h-[36px] max-w-full rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2 text-xs text-[var(--kb-ink)]"
          >
            {cycles.map((c) => (
              <option key={c.uuid} value={c.cycleId}>
                Cycle {c.cycleId} ({c.teamA} vs {c.teamB})
              </option>
            ))}
          </select>
        </label>

        <div className="inline-flex rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] p-0.5">
          {([1, 2] as const).map((inn) => (
            <button
              key={inn}
              type="button"
              onClick={() => {
                setSelectedSeq(null);
                setHistoricalSnapshot(null);
                void loadBase(selectedCycleId, inn);
              }}
              className={`min-h-[32px] rounded px-3 text-xs font-semibold ${
                selectedInnings === inn
                  ? "bg-[var(--kb-pitch)] text-[var(--kb-on-pitch)]"
                  : "text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]"
              }`}
            >
              Innings {inn}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTables((v) => !v)}
          className="ml-auto min-h-[36px] rounded border border-[var(--kb-rule)] px-3 text-xs font-medium text-[var(--kb-ink)] hover:bg-[var(--kb-wash)]"
        >
          {showTables ? "Hide accessible tables" : "Show accessible tables"}
        </button>
      </div>

      {/* Historical Replay Attempt Scrubber (X1) */}
      <section
        aria-label="Historical replay controls"
        className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--kb-ink)]">
              Delivery-by-Delivery Replay
            </h2>
          </div>
          {activeAttempt ? (
            <span className="kb-tabular font-mono text-xs text-[var(--kb-secondary)]">
              Attempt {Math.max(1, currentAttemptIndex + 1)} of {attempts.length} · Seq #
              {activeAttempt.seq} ({activeAttempt.overs} ov) ·{" "}
              {activeAttempt.isLegal
                ? `${activeAttempt.batRuns + activeAttempt.extras} runs`
                : `${activeAttempt.extraType ?? "extra"} (+${activeAttempt.extras})`}
            </span>
          ) : null}
        </div>

        {attempts.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                disabled={currentAttemptIndex <= 0}
                onClick={() => {
                  const prev = attempts[Math.max(0, currentAttemptIndex - 1)];
                  if (prev) void enterReplayAtSeq(prev.seq);
                }}
                className="min-h-[36px] px-3 text-xs"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous attempt</span>
              </Button>

              <input
                type="range"
                aria-label="Replay delivery attempt slider"
                min={0}
                max={Math.max(0, attempts.length - 1)}
                value={Math.max(0, currentAttemptIndex)}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  const target = attempts[idx];
                  if (target) void enterReplayAtSeq(target.seq);
                }}
                className="flex-1 accent-[var(--kb-pitch)]"
              />

              <Button
                variant="secondary"
                disabled={currentAttemptIndex < 0 || currentAttemptIndex >= attempts.length - 1}
                onClick={() => {
                  const next = attempts[Math.min(attempts.length - 1, currentAttemptIndex + 1)];
                  if (next) void enterReplayAtSeq(next.seq);
                }}
                className="min-h-[36px] px-3 text-xs"
              >
                <span>Next attempt</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {isHistoricalMode && historicalSnapshot ? (
              <div className="rounded border-l-4 border-l-[var(--kb-marker)] bg-[var(--kb-paper)] p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--kb-ink)]">
                    {historicalSnapshot.battingTeam}: {historicalSnapshot.score.runs}/
                    {historicalSnapshot.score.wickets} ({historicalSnapshot.score.overs} ov) at
                    Delivery #{historicalSnapshot.seq}
                  </p>
                  <Link
                    href={`/matches/${encodeURIComponent(matchId)}?cycle=${historicalSnapshot.cycleId}&seq=${historicalSnapshot.seq}`}
                    className="text-xs font-semibold text-[var(--kb-link)] underline"
                  >
                    Open snapshot in Match Hub
                  </Link>
                </div>
                <p className="mt-1 text-xs text-[var(--kb-secondary)]">
                  Predictions are disabled during historical replay. Live match progress continues
                  independently in the background.
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-[var(--kb-secondary)]">
            No deliveries recorded yet for this cycle/innings.
          </p>
        )}
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded border border-[var(--kb-live)] bg-[var(--kb-alert-wash)] p-4 text-sm text-[var(--kb-live)]"
        >
          {error}
        </div>
      ) : loading || !insights ? (
        <div className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6 text-sm text-[var(--kb-secondary)]">
          Loading deterministic cricket analytics…
        </div>
      ) : (
        <div className="space-y-6">
          {/* Verified Turning Point (X5) */}
          <section className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
            <SectionHeader title="Key Turning Point" accentRule />
            {insights.analytics.turningPoint ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="flex items-center gap-2 text-sm font-bold text-[var(--kb-ink)]">
                    <Target className="h-4 w-4 text-[var(--kb-marker)]" aria-hidden="true" />
                    <span>{insights.analytics.turningPoint.title}</span>
                  </p>
                  <p className="text-sm text-[var(--kb-secondary)]">
                    {insights.analytics.turningPoint.explanation}
                  </p>
                  <p className="font-mono text-xs text-[var(--kb-secondary)]">
                    Before: {insights.analytics.turningPoint.beforeValue} → After:{" "}
                    {insights.analytics.turningPoint.afterValue}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (insights.analytics.turningPoint) {
                      void enterReplayAtSeq(insights.analytics.turningPoint.seq);
                    }
                  }}
                  className="min-h-[36px] px-3 text-xs"
                >
                  View delivery evidence (#{insights.analytics.turningPoint.seq})
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[var(--kb-secondary)]">
                No verified turning point is available yet.
              </p>
            )}
          </section>

          {/* Manhattan Chart (X2) */}
          <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
            <SectionHeader
              title="Manhattan — Runs per Over"
              subtitle={`Innings ${insights.innings} · Cycle ${insights.cycleId} · Seq #${insights.lastSeq}`}
              accentRule
            />
            {insights.analytics.manhattan.length === 0 ? (
              <p className="text-sm text-[var(--kb-secondary)]">No overs bowled yet.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <svg
                    role="img"
                    aria-label="Manhattan chart showing runs scored per over"
                    viewBox={`0 0 ${Math.max(320, insights.analytics.manhattan.length * 36)} 140`}
                    className="h-36 w-full min-w-[320px]"
                  >
                    {insights.analytics.manhattan.map((m, idx) => {
                      const barHeight = Math.round((m.runs / manhattanMaxRuns) * 95);
                      const x = idx * 36 + 8;
                      const y = 110 - barHeight;
                      return (
                        <g key={m.over}>
                          <rect
                            x={x}
                            y={y}
                            width={22}
                            height={Math.max(2, barHeight)}
                            fill={m.completed ? "#073C32" : "#FF9E42"}
                            opacity={m.completed ? 1 : 0.75}
                          />
                          <text
                            x={x + 11}
                            y={Math.max(12, y - 4)}
                            textAnchor="middle"
                            fontSize="9"
                            fill="#15231F"
                          >
                            {m.runs}
                          </text>
                          <text x={x + 11} y={128} textAnchor="middle" fontSize="9" fill="#51605A">
                            {m.over}
                            {m.completed ? "" : "*"}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
                {showTables ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <caption className="sr-only">Runs per over breakdown</caption>
                      <thead>
                        <tr className="border-b border-[var(--kb-rule)] text-[var(--kb-secondary)]">
                          <th className="py-1.5 pr-3">Over</th>
                          <th className="py-1.5 pr-3">Runs (incl. extras)</th>
                          <th className="py-1.5 pr-3">Legal Balls</th>
                          <th className="py-1.5 pr-3">Attempts</th>
                          <th className="py-1.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--kb-rule)]">
                        {insights.analytics.manhattan.map((m) => (
                          <tr key={m.over}>
                            <td className="py-1.5 pr-3 font-medium">Over {m.over}</td>
                            <td className="kb-tabular py-1.5 pr-3">{m.runs}</td>
                            <td className="kb-tabular py-1.5 pr-3">{m.legalBalls}/6</td>
                            <td className="kb-tabular py-1.5 pr-3">{m.attempts}</td>
                            <td className="py-1.5 text-[var(--kb-secondary)]">
                              {m.partialLabel ?? "Completed"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </>
            )}
          </section>

          {/* Worm & Run-Rate Summary (X2) */}
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
              <SectionHeader
                title="Worm — Cumulative Progression"
                subtitle={`Final cumulative total: ${insights.analytics.totalRuns} runs`}
                accentRule
              />
              {insights.analytics.worm.length === 0 ? (
                <p className="text-sm text-[var(--kb-secondary)]">No deliveries recorded yet.</p>
              ) : (
                <svg
                  role="img"
                  aria-label="Worm chart showing cumulative runs by delivery attempt"
                  viewBox="0 0 360 140"
                  className="h-36 w-full"
                >
                  <polyline
                    fill="none"
                    stroke="#073C32"
                    strokeWidth="2"
                    points={insights.analytics.worm
                      .map((w, i, arr) => {
                        const x = arr.length > 1 ? (i / (arr.length - 1)) * 340 + 10 : 10;
                        const y = 125 - (w.cumulativeRuns / wormMaxRuns) * 110;
                        return `${x},${y}`;
                      })
                      .join(" ")}
                  />
                  {insights.analytics.worm
                    .filter((w) => w.isWicket)
                    .map((w) => {
                      const idx = w.attemptIndex - 1;
                      const len = insights.analytics.worm.length;
                      const x = len > 1 ? (idx / (len - 1)) * 340 + 10 : 10;
                      const y = 125 - (w.cumulativeRuns / wormMaxRuns) * 110;
                      return <circle key={w.seq} cx={x} cy={y} r={3.5} fill="#B31E33" />;
                    })}
                </svg>
              )}
            </section>

            <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
              <SectionHeader
                title="Run Rate & Scoring Distribution"
                subtitle="Batter runs + extras = innings total"
                accentRule
              />
              {(() => {
                const latestRate =
                  insights.analytics.runRate[insights.analytics.runRate.length - 1];
                const dist = insights.analytics.scoringDistribution;
                return (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded bg-[var(--kb-paper)] p-3">
                        <p className="text-[var(--kb-secondary)]">Current Run Rate</p>
                        <p className="kb-tabular text-lg font-bold text-[var(--kb-ink)]">
                          {latestRate?.currentRunRate !== null &&
                          latestRate?.currentRunRate !== undefined
                            ? latestRate.currentRunRate.toFixed(2)
                            : "—"}
                        </p>
                      </div>
                      <div className="rounded bg-[var(--kb-paper)] p-3">
                        <p className="text-[var(--kb-secondary)]">Required Run Rate</p>
                        <p className="kb-tabular text-lg font-bold text-[var(--kb-ink)]">
                          {latestRate?.requiredRunRate !== null &&
                          latestRate?.requiredRunRate !== undefined
                            ? latestRate.requiredRunRate.toFixed(2)
                            : "—"}
                        </p>
                      </div>
                    </div>
                    <p className="text-[var(--kb-secondary)]">
                      Batter runs: <strong>{dist.batterRuns.totalBatRuns}</strong> (0s:{" "}
                      {dist.batterRuns.dots}, 1s: {dist.batterRuns.ones}, 2s: {dist.batterRuns.twos}
                      , 3s: {dist.batterRuns.threes}, 4s: {dist.batterRuns.fours}, 6s:{" "}
                      {dist.batterRuns.sixes}) · Extras: <strong>{dist.extras.totalExtras}</strong>{" "}
                      (Wd: {dist.extras.wides}, Nb: {dist.extras.noBalls}, B: {dist.extras.byes},
                      Lb: {dist.extras.legByes}) · Total: <strong>{dist.totalInningsRuns}</strong>
                    </p>
                  </div>
                );
              })()}
            </section>
          </div>

          {/* Recorded Shot Wagon Wheel (X4) & Rolling 12-Legal-Ball Momentum (X5) */}
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
              <SectionHeader
                title="Recorded Shot Wagon Wheel"
                subtitle={`Recorded shot directions: ${insights.analytics.wagonWheel.recordedCount} · Direction unavailable: ${insights.analytics.wagonWheel.unknownCount}`}
                accentRule
              />
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <svg
                  role="img"
                  aria-label="Cricket wagon wheel showing recorded shot directions"
                  viewBox="0 0 200 200"
                  className="h-44 w-44 shrink-0"
                >
                  <circle
                    cx="100"
                    cy="100"
                    r="90"
                    fill="#E4F1E9"
                    stroke="#073C32"
                    strokeWidth="1.5"
                  />
                  <rect x="96" y="88" width="8" height="24" fill="#D6DDD6" />
                  {insights.analytics.wagonWheel.shots.map((s) => {
                    const rad = ((s.angleDeg - 90) * Math.PI) / 180;
                    const len = s.batRuns === 6 ? 86 : s.batRuns === 4 ? 78 : 52;
                    const x2 = 100 + Math.cos(rad) * len;
                    const y2 = 100 + Math.sin(rad) * len;
                    const color =
                      s.batRuns === 6 ? "#B31E33" : s.batRuns === 4 ? "#FF9E42" : "#073C32";
                    return (
                      <line
                        key={s.seq}
                        x1="100"
                        y1="100"
                        x2={x2}
                        y2={y2}
                        stroke={color}
                        strokeWidth={s.batRuns >= 4 ? "2.2" : "1.2"}
                      />
                    );
                  })}
                </svg>
                {showTables ? (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Recorded shot metadata table"
                    className="max-h-44 w-full overflow-y-auto focus:outline-2 focus:outline-[var(--kb-pitch)]"
                  >
                    <table className="w-full text-left text-xs">
                      <caption className="sr-only">Recorded shot metadata</caption>
                      <thead>
                        <tr className="border-b border-[var(--kb-rule)] text-[var(--kb-secondary)]">
                          <th className="py-1 pr-2">Seq</th>
                          <th className="py-1 pr-2">Batter</th>
                          <th className="py-1 pr-2">Runs</th>
                          <th className="py-1">Sector / Direction</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--kb-rule)]">
                        {insights.analytics.wagonWheel.shots.slice(-12).map((s) => (
                          <tr key={s.seq}>
                            <td className="py-1 pr-2 font-mono">#{s.seq}</td>
                            <td className="py-1 pr-2">{s.batterName}</td>
                            <td className="kb-tabular py-1 pr-2">{s.batRuns}</td>
                            <td className="py-1">
                              {s.sector} ({s.angleDeg}°)
                            </td>
                          </tr>
                        ))}
                        {insights.analytics.wagonWheel.unrecordedSeqs.slice(-4).map((seq) => (
                          <tr key={`unk-${seq}`}>
                            <td className="py-1 pr-2 font-mono">#{seq}</td>
                            <td className="py-1 pr-2 text-[var(--kb-secondary)]">—</td>
                            <td className="py-1 pr-2 text-[var(--kb-secondary)]">—</td>
                            <td className="py-1 text-[var(--kb-secondary)]">Not recorded</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
              <SectionHeader
                title="Rolling 12-Legal-Ball Momentum"
                subtitle="Includes extras within the 12-legal-ball window"
                accentRule
              />
              {(() => {
                const latestMom =
                  insights.analytics.momentum[insights.analytics.momentum.length - 1];
                if (!latestMom) {
                  return (
                    <p className="text-sm text-[var(--kb-secondary)]">No momentum data yet.</p>
                  );
                }
                return (
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between rounded bg-[var(--kb-paper)] p-3">
                      <span>
                        Window: <strong>{latestMom.legalBallsInWindow}/12 legal balls</strong>{" "}
                        {latestMom.partial ? "(Partial window)" : ""}
                      </span>
                      <span className="kb-tabular font-bold text-[var(--kb-ink)]">
                        {latestMom.runsInWindow} runs · {latestMom.wicketsInWindow} wkts ·{" "}
                        {latestMom.rollingRunRate !== null
                          ? `${latestMom.rollingRunRate.toFixed(2)} RPO`
                          : "—"}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
