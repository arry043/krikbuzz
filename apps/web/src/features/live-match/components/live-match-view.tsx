"use client";

import type { Ball } from "@krikbuzz/contracts";
import {
  AppHeader,
  Badge,
  BallChip,
  BrandLogo,
  EmptyState,
  OverLabel,
  PageContainer,
  PlayerLedger,
  ScoreHeader,
  SectionHeader,
} from "@krikbuzz/ui";

import { AccountMenu } from "@/features/auth";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useLiveMatch } from "../hooks/use-live-match";

function describeFactualDelivery(ball: Ball): string {
  if (ball.isWicket && ball.dismissal) {
    const bowlerPart = ball.dismissal.creditedBowler ? ` off ${ball.dismissal.creditedBowler}` : "";
    return `WICKET — ${ball.dismissal.batter} (${ball.dismissal.kind.replace("_", " ")})${bowlerPart}.`;
  }
  if (ball.extraType === "wide") {
    return `WIDE — ${ball.extras} extra run${ball.extras === 1 ? "" : "s"} off ${ball.bowler}.`;
  }
  if (ball.extraType === "no_ball") {
    return `NO BALL — ${ball.runs} run${ball.runs === 1 ? "" : "s"} off ${ball.bowler} (Free Hit next).`;
  }
  if (ball.extraType === "bye") {
    return `BYE — ${ball.extras} bye run${ball.extras === 1 ? "" : "s"}.`;
  }
  if (ball.extraType === "leg_bye") {
    return `LEG BYE — ${ball.extras} leg-bye run${ball.extras === 1 ? "" : "s"}.`;
  }
  if (ball.batRuns === 6) {
    return `SIX — ${ball.striker} hits ${ball.bowler} for six!`;
  }
  if (ball.batRuns === 4) {
    return `FOUR — ${ball.striker} scores four off ${ball.bowler}.`;
  }
  if (ball.batRuns === 0) {
    return `DOT — ${ball.bowler} to ${ball.striker}, no run.`;
  }
  return `${ball.batRuns} RUN${ball.batRuns === 1 ? "" : "S"} — ${ball.striker} off ${ball.bowler}.`;
}

export function LiveMatchView() {
  const { match, scorecard, recentBalls, feedStatus, freeHit, resultBanner, errorMessage } =
    useLiveMatch("demo");

  const reducedMotion = usePreferencesStore((s) => s.reducedMotion);
  const dataSaver = usePreferencesStore((s) => s.dataSaver);

  const currentInningsCard = scorecard?.innings.find((i) => i.innings === match?.innings);
  const strikerStat = currentInningsCard?.batting.find((b) => b.player === match?.striker);
  const nonStrikerStat = currentInningsCard?.batting.find((b) => b.player === match?.nonStriker);
  const bowlerStat = currentInningsCard?.bowling.find((b) => b.player === match?.bowler);

  const currentOverBalls = match
    ? [...recentBalls]
        .filter(
          (b) =>
            b.cycleId === match.cycleId && b.innings === match.innings && b.over === match.over,
        )
        .sort((a, b) => a.seq - b.seq)
    : [];

  const runsNeeded =
    match?.target !== null && match?.target !== undefined
      ? Math.max(0, match.target - match.score.runs)
      : null;
  const ballsRemaining = match ? Math.max(0, 120 - match.score.legalBalls) : null;

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            {match ? (
              <Badge tone="neutral" className="hidden md:inline-flex">
                Cycle {match.cycleId} · Seq {match.lastSeq}
              </Badge>
            ) : null}
            <AccountMenu />
          </div>
        }
      />

      {match ? (
        <ScoreHeader
          fixtureTitle={`${match.title} · ${match.format} · Innings ${match.innings}`}
          battingTeam={match.battingTeam}
          runs={match.score.runs}
          wickets={match.score.wickets}
          overs={match.score.overs}
          runRate={match.score.runRate}
          target={match.target}
          runsNeeded={runsNeeded}
          ballsRemaining={ballsRemaining}
          requiredRunRate={match.requiredRunRate}
          resultText={resultBanner}
          simulated={match.simulated}
          feedStatus={feedStatus}
          reducedMotion={reducedMotion}
          dataSaver={dataSaver}
          animateScore={!reducedMotion && !dataSaver}
        />
      ) : (
        <section
          aria-label="Loading match scoreboard"
          className="bg-[var(--kb-pitch)] px-4 py-6 text-[var(--kb-on-pitch)] sm:px-6"
        >
          <div className="mx-auto max-w-[1440px] space-y-2">
            <div className="h-4 w-48 animate-pulse rounded bg-white/15" />
            <div className="h-10 w-64 animate-pulse rounded bg-white/20" />
          </div>
        </section>
      )}

      <PageContainer>
        <main id="main-content" tabIndex={-1} className="space-y-6 py-6 focus:outline-none">
          {errorMessage ? (
            <EmptyState title="Match feed temporarily unavailable" description={errorMessage} />
          ) : null}

          {match ? (
            <>
              {freeHit ? (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 border border-[var(--kb-orange)] bg-[var(--kb-sheet)] px-3 py-1.5 text-xs font-bold tracking-wider uppercase text-[var(--kb-ink)]"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--kb-orange)]" aria-hidden="true" />
                  Free Hit Next Delivery
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Active Crease & Current Over */}
                <div className="space-y-6 lg:col-span-7">
                  <section aria-label="Active batters and bowler" className="space-y-3">
                    <SectionHeader
                      title="At the Crease"
                      subtitle={`${match.battingTeam} batting · ${match.bowlingTeam} bowling`}
                      accentRule
                    />
                    <PlayerLedger
                      batters={[
                        {
                          name: match.striker,
                          runs: strikerStat?.runs ?? 0,
                          balls: strikerStat?.balls ?? 0,
                          fours: strikerStat?.fours ?? 0,
                          sixes: strikerStat?.sixes ?? 0,
                          strikeRate: strikerStat?.strikeRate ?? null,
                          onStrike: true,
                        },
                        {
                          name: match.nonStriker,
                          runs: nonStrikerStat?.runs ?? 0,
                          balls: nonStrikerStat?.balls ?? 0,
                          fours: nonStrikerStat?.fours ?? 0,
                          sixes: nonStrikerStat?.sixes ?? 0,
                          strikeRate: nonStrikerStat?.strikeRate ?? null,
                          onStrike: false,
                        },
                      ]}
                      bowler={{
                        name: match.bowler,
                        overs: bowlerStat?.overs ?? "0.0",
                        maidens: bowlerStat?.maidens ?? 0,
                        runs: bowlerStat?.runs ?? 0,
                        wickets: bowlerStat?.wickets ?? 0,
                        economy: bowlerStat?.economy ?? null,
                      }}
                    />
                  </section>

                  <section aria-label="Current over deliveries" className="space-y-3">
                    <OverLabel
                      overNumber={match.over}
                      isCurrent
                      totalRuns={currentOverBalls.reduce((sum, b) => sum + b.runs, 0)}
                    />
                    <div className="flex flex-wrap items-center gap-2 border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-3.5">
                      {currentOverBalls.length > 0 ? (
                        currentOverBalls.map((ball, idx) => (
                          <BallChip
                            key={ball.seq}
                            ball={{
                              seq: ball.seq,
                              runs: ball.runs,
                              batRuns: ball.batRuns,
                              extras: ball.extras,
                              extraType: ball.extraType,
                              isLegal: ball.isLegal,
                              isWicket: ball.isWicket,
                              dismissalKind: ball.dismissal?.kind ?? null,
                            }}
                            highlightLatest={idx === currentOverBalls.length - 1}
                          />
                        ))
                      ) : (
                        <span className="text-sm text-[var(--kb-secondary)]">
                          Waiting for the first delivery of Over {match.over}…
                        </span>
                      )}
                    </div>
                  </section>
                </div>

                {/* Recent Delivery Feed (factual descriptions only, not AI commentary) */}
                <div className="space-y-3 lg:col-span-5">
                  <SectionHeader
                    title="Live Ball Ledger"
                    subtitle="Persisted delivery sequence from PostgreSQL"
                  />
                  {recentBalls.length > 0 ? (
                    <ul className="divide-y divide-[var(--kb-rule)] border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                      {recentBalls.slice(0, 14).map((ball, idx) => (
                        <li
                          key={ball.seq}
                          className={`flex items-start gap-3 px-3.5 py-2.5 ${
                            idx === 0 ? "border-l-[3px] border-l-[var(--kb-orange)]" : ""
                          }`}
                        >
                          <div className="shrink-0 pt-0.5">
                            <span className="kb-tabular font-mono text-xs font-bold text-[var(--kb-secondary)]">
                              {ball.over - 1}.{ball.ball}
                            </span>
                          </div>
                          <BallChip
                            ball={{
                              seq: ball.seq,
                              runs: ball.runs,
                              batRuns: ball.batRuns,
                              extras: ball.extras,
                              extraType: ball.extraType,
                              isLegal: ball.isLegal,
                              isWicket: ball.isWicket,
                              dismissalKind: ball.dismissal?.kind ?? null,
                            }}
                            highlightLatest={idx === 0}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--kb-ink)]">
                              {describeFactualDelivery(ball)}
                            </p>
                            <p className="kb-tabular mt-0.5 font-mono text-xs text-[var(--kb-secondary)]">
                              Seq #{ball.seq} · {ball.score.runs}/{ball.score.wickets} (
                              {ball.score.overs})
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      title="No deliveries committed yet"
                      description="Waiting for the simulator to commit the opening delivery."
                    />
                  )}
                </div>
              </div>
            </>
          ) : null}
        </main>
      </PageContainer>
    </div>
  );
}
