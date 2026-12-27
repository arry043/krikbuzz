"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Ball } from "@krikbuzz/contracts";
import {
  ChevronDown,
  ChevronRight,
  MessageCircle,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AppHeader,
  Badge,
  BallChip,
  BrandLogo,
  Button,
  EmptyState,
  OverLabel,
  PageContainer,
  PlayerLedger,
  ScoreHeader,
  SectionHeader,
} from "@krikbuzz/ui";

import { AccountMenu } from "@/features/auth";
import { MatchAskWidget } from "@/features/ask/components/match-ask-widget";
import { MatchChatWidget } from "@/features/chat/components/match-chat-widget";
import {
  fetchHistoricalSnapshot,
  type HistoricalSnapshotPayload,
} from "@/features/insights/insights.api";
import { ShareSnapshotButton } from "@/features/insights/components/share-snapshot-button";
import { CricketEventOverlay } from "@/features/cricket-animations/components/CricketEventOverlay";
import { CricketEventStage } from "@/features/cricket-animations/components/CricketEventStage";
import { useCricketEventAnimation } from "@/features/cricket-animations/use-cricket-event-animation";
import { InstallAppButton } from "@/features/pwa/install-app-button";
import { PredictionWidget } from "@/features/predictions/components/prediction-widget";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useLiveMatch } from "../hooks/use-live-match";
import { useLiveMatchStore } from "../stores/live-match.store";
import { ConnectionBanner } from "./connection-banner";
import { MatchNav } from "./match-nav";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { MobileSheet } from "./mobile-sheet";
import { StickyCompactBar } from "./sticky-compact-bar";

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

export interface LiveMatchViewProps {
  matchId?: string;
  /** When rendered inside /matches/[id]/layout.tsx, the layout owns the single WS connection. */
  ownedByLayout?: boolean;
}

export function LiveMatchView({ matchId = "demo", ownedByLayout = false }: LiveMatchViewProps) {
  // Always call hook unconditionally; when ownedByLayout=true, read from store directly via wrapper
  if (ownedByLayout) {
    return <LiveMatchContent matchId={matchId} showMasthead={false} />;
  }
  return <StandaloneLiveMatch matchId={matchId} />;
}

function StandaloneLiveMatch({ matchId }: { matchId: string }) {
  const { retry } = useLiveMatch(matchId);
  return <LiveMatchContent matchId={matchId} showMasthead onRetry={retry} />;
}

function LiveMatchContent({
  matchId,
  showMasthead,
  onRetry,
}: {
  matchId: string;
  showMasthead: boolean;
  onRetry?: () => void;
}) {
  const match = useLiveMatchStore((s) => s.match);
  const scorecard = useLiveMatchStore((s) => s.scorecard);
  const recentBalls = useLiveMatchStore((s) => s.recentBalls);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);
  const freeHit = useLiveMatchStore((s) => s.freeHit);
  const resultBanner = useLiveMatchStore((s) => s.resultBanner);
  const lastUpdatedAt = useLiveMatchStore((s) => s.lastUpdatedAt);
  const errorMessage = useLiveMatchStore((s) => s.errorMessage);

  const reducedMotion = usePreferencesStore((s) => s.reducedMotion);
  const dataSaver = usePreferencesStore((s) => s.dataSaver);
  const [announcementsEnabled, setAnnouncementsEnabled] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<"ask" | "chat" | null>(null);
  const [expandedOvers, setExpandedOvers] = useState<Record<string, boolean>>({});
  const [isDesktop, setIsDesktop] = useState(false);
  const animationStageRef = useRef<HTMLDivElement | null>(null);
  const animationTypographyRef = useRef<HTMLSpanElement | null>(null);
  const scoreHeaderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const router = useRouter();
  const searchParams = useSearchParams();
  const cycleParamRaw = searchParams.get("cycle");
  const seqParamRaw = searchParams.get("seq");
  const cycleParam = cycleParamRaw && /^\d+$/.test(cycleParamRaw) ? Number(cycleParamRaw) : null;
  const seqParam = seqParamRaw && /^\d+$/.test(seqParamRaw) ? Number(seqParamRaw) : null;
  const isHistoricalQuery =
    cycleParam !== null && seqParam !== null && cycleParam >= 1 && seqParam >= 1;

  const { frame: animationFrame } = useCricketEventAnimation({
    latestBall: recentBalls[0] ?? null,
    isHistoricalQuery,
    isReconnectReplay: feedStatus === "catching_up" || feedStatus === "replay",
    reducedMotion,
    animationsEnabled: !dataSaver,
    compact: !isDesktop,
    stageRef: animationStageRef,
    typographyRef: animationTypographyRef,
    scoreboardRef: scoreHeaderRef,
  });

  const [historicalSnapshot, setHistoricalSnapshot] = useState<HistoricalSnapshotPayload | null>(
    null,
  );
  const [historicalError, setHistoricalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHistoricalQuery || cycleParam === null || seqParam === null) {
      setHistoricalSnapshot(null);
      setHistoricalError(null);
      return;
    }
    const controller = new AbortController();
    setHistoricalError(null);
    void fetchHistoricalSnapshot(matchId, cycleParam, seqParam, controller.signal)
      .then((snap) => {
        setHistoricalSnapshot(snap);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setHistoricalSnapshot(null);
        setHistoricalError(
          err instanceof Error ? err.message : "Historical snapshot is unavailable.",
        );
      });
    return () => controller.abort();
  }, [cycleParam, isHistoricalQuery, matchId, seqParam]);

  const currentInningsCard = scorecard?.innings.find((i) => i.innings === match?.innings);
  const strikerStat = currentInningsCard?.batting.find((b) => b.player === match?.striker);
  const nonStrikerStat = currentInningsCard?.batting.find((b) => b.player === match?.nonStriker);
  const bowlerStat = currentInningsCard?.bowling.find((b) => b.player === match?.bowler);
  const latestWicket =
    currentInningsCard && currentInningsCard.fallOfWickets.length > 0
      ? currentInningsCard.fallOfWickets[currentInningsCard.fallOfWickets.length - 1]
      : null;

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

  const latestBall = recentBalls[0];
  const announcementText =
    match && latestBall
      ? `${match.battingTeam}, ${match.score.runs} for ${match.score.wickets} after ${match.score.overs} overs. ${describeFactualDelivery(latestBall)}`
      : "";

  const firstInningsCard =
    match?.innings === 2 ? scorecard?.innings.find((i) => i.innings === 1) : undefined;
  const oppositionScore = firstInningsCard
    ? `${firstInningsCard.team} ${firstInningsCard.score.runs}/${firstInningsCard.score.wickets} (${firstInningsCard.score.overs})`
    : null;

  const groupedOvers = useMemo(() => {
    const groups: Array<{ key: string; innings: number; over: number; balls: Ball[] }> = [];
    const byKey = new Map<string, { key: string; innings: number; over: number; balls: Ball[] }>();
    for (const ball of recentBalls.slice(0, 24)) {
      const key = `${ball.cycleId}-${ball.innings}-${ball.over}`;
      let g = byKey.get(key);
      if (!g) {
        g = { key, innings: ball.innings, over: ball.over, balls: [] };
        byKey.set(key, g);
        groups.push(g);
      }
      g.balls.push(ball);
    }
    return groups;
  }, [recentBalls]);

  const headerActions = match ? (
    <>
      <button
        type="button"
        onClick={() => setAnnouncementsEnabled((v) => !v)}
        aria-pressed={!announcementsEnabled}
        aria-label={
          announcementsEnabled
            ? "Audio: pause live score announcements"
            : "Muted: resume live score announcements"
        }
        title={
          announcementsEnabled
            ? "Pause live score announcements"
            : "Resume live score announcements"
        }
        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[var(--kb-radius-sm)] border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[var(--kb-marker)]"
      >
        {announcementsEnabled ? (
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{announcementsEnabled ? "Audio" : "Muted"}</span>
      </button>
      <ShareSnapshotButton
        matchId={matchId}
        cycleId={match.cycleId}
        seq={match.lastSeq}
        title={match.title}
        scoreLabel={`${match.score.runs}/${match.score.wickets} (${match.score.overs})`}
      />
    </>
  ) : null;

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] pb-16 text-[var(--kb-ink)] md:pb-0">
      {showMasthead ? (
        <>
          <AppHeader
            left={<BrandLogo />}
            right={
              <div className="flex items-center gap-1.5 sm:gap-2">
                {match ? (
                  <Badge tone="neutral" className="hidden md:inline-flex">
                    Cycle {match.cycleId} · Seq {match.lastSeq}
                  </Badge>
                ) : null}
                <InstallAppButton />
                <AccountMenu />
              </div>
            }
          />
          <MatchNav matchId={matchId} />
        </>
      ) : null}

      <StickyCompactBar targetRef={scoreHeaderRef} match={match} feedStatus={feedStatus} />

      <CricketEventOverlay frame={animationFrame} />

      <div ref={scoreHeaderRef}>
        {isHistoricalQuery && historicalSnapshot ? (
          <ScoreHeader
            fixtureTitle={`${historicalSnapshot.title} · Historical Replay · Delivery #${historicalSnapshot.seq}`}
            battingTeam={historicalSnapshot.battingTeam}
            runs={historicalSnapshot.score.runs}
            wickets={historicalSnapshot.score.wickets}
            overs={historicalSnapshot.score.overs}
            runRate={historicalSnapshot.score.runRate}
            target={historicalSnapshot.target}
            runsNeeded={
              historicalSnapshot.target !== null
                ? Math.max(0, historicalSnapshot.target - historicalSnapshot.score.runs)
                : null
            }
            ballsRemaining={Math.max(0, 120 - historicalSnapshot.score.legalBalls)}
            requiredRunRate={null}
            resultText={`Historical Snapshot · Cycle ${historicalSnapshot.cycleId} · Seq #${historicalSnapshot.seq}`}
            simulated
            feedStatus="live"
            reducedMotion
            dataSaver
            animateScore={false}
          />
        ) : match ? (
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
            oppositionScore={oppositionScore}
            resultText={resultBanner}
            simulated={match.simulated}
            feedStatus={feedStatus}
            reducedMotion={reducedMotion}
            dataSaver={dataSaver}
            animateScore={!reducedMotion && !dataSaver}
            actions={headerActions}
            stageSlot={
              <CricketEventStage
                stageRef={animationStageRef}
                typographyRef={animationTypographyRef}
                frame={animationFrame}
                compact={!isDesktop}
              />
            }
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
      </div>

      <PageContainer>
        <main id="main-content" tabIndex={-1} className="space-y-5 py-4 sm:py-5 focus:outline-none">
          <h1 className="sr-only">Krikbuzz Live Match Centre</h1>
          {isHistoricalQuery ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--kb-marker)] bg-[var(--kb-sheet)] p-4"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--kb-ink)]">
                  {historicalError
                    ? "Historical Snapshot Unavailable"
                    : `Historical Replay · Cycle ${cycleParam} · Ball #${seqParam}`}
                </p>
                <p className="text-xs text-[var(--kb-secondary)]">
                  {historicalError
                    ? historicalError
                    : "Live match updates continue independently in the background. Historical predictions are disabled."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {historicalSnapshot ? (
                  <ShareSnapshotButton
                    matchId={matchId}
                    cycleId={historicalSnapshot.cycleId}
                    seq={historicalSnapshot.seq}
                    title={historicalSnapshot.title}
                    scoreLabel={`${historicalSnapshot.score.runs}/${historicalSnapshot.score.wickets} (${historicalSnapshot.score.overs})`}
                  />
                ) : null}
                <Button
                  variant="primary"
                  onClick={() => {
                    router.replace(`/matches/${encodeURIComponent(matchId)}`);
                  }}
                  className="min-h-[36px] px-3 text-xs"
                >
                  Return to Live
                </Button>
              </div>
            </div>
          ) : null}
          <ConnectionBanner
            feedStatus={feedStatus}
            lastUpdatedAt={lastUpdatedAt}
            errorMessage={errorMessage}
            onRetry={onRetry}
            announcementsEnabled={announcementsEnabled}
            announcementText={announcementText}
          />

          {errorMessage && !match ? (
            <EmptyState title="Match feed temporarily unavailable" description={errorMessage} />
          ) : null}

          {match ? (
            <>
              {freeHit ? (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 border border-[var(--kb-marker)] bg-[var(--kb-sheet)] px-3 py-1.5 text-xs font-bold tracking-wider uppercase text-[var(--kb-ink)]"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--kb-marker)]" aria-hidden="true" />
                  Free Hit Next Delivery
                </div>
              ) : null}

              {/* Mobile 1-Tap Shortcut Row */}
              <div aria-label="Quick match actions" className="grid grid-cols-3 gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileSheet("ask")}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2 text-xs font-semibold text-[var(--kb-ink)] active:scale-[0.98] hover:border-[var(--kb-pitch)]"
                >
                  <Sparkles className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
                  <span>Ask AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheet("chat")}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2 text-xs font-semibold text-[var(--kb-ink)] active:scale-[0.98] hover:border-[var(--kb-pitch)]"
                >
                  <MessageCircle className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
                  <span>Fan Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document.getElementById("predict-card")?.scrollIntoView({
                      behavior: reducedMotion ? "auto" : "smooth",
                      block: "center",
                    });
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2 text-xs font-semibold text-[var(--kb-ink)] active:scale-[0.98] hover:border-[var(--kb-pitch)]"
                >
                  <Target className="h-4 w-4 text-[var(--kb-marker)]" aria-hidden="true" />
                  <span>Predict</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Main Column: Crease + Current Over + Recent Deliveries */}
                <div className="space-y-6 lg:col-span-8">
                  <div className="space-y-3">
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
                  </div>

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
                        <span className="text-sm text-[var(--kb-ink-secondary)]">
                          Waiting for the first delivery of Over {match.over}…
                        </span>
                      )}
                    </div>
                  </section>

                  <section aria-label="Recent deliveries" className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SectionHeader
                        title="Ball-by-Ball Updates"
                        subtitle="Follow every delivery as it happens."
                      />
                      <Link
                        href={`/matches/${encodeURIComponent(matchId)}/commentary`}
                        className="text-xs font-semibold text-[var(--kb-link)] hover:underline"
                      >
                        Full commentary →
                      </Link>
                    </div>
                    {groupedOvers.length > 0 ? (
                      <div className="space-y-3">
                        {groupedOvers.map((group, groupIdx) => {
                          const isExpanded = groupIdx === 0 || Boolean(expandedOvers[group.key]);
                          const overRuns = group.balls.reduce((sum, b) => sum + b.runs, 0);
                          return (
                            <div
                              key={group.key}
                              className="overflow-hidden rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
                            >
                              {groupIdx === 0 ? (
                                <div className="flex items-center justify-between border-b border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--kb-ink)]">
                                  <span>
                                    Innings {group.innings} · Over {group.over}
                                  </span>
                                  <span className="kb-tabular text-[var(--kb-secondary)]">
                                    {overRuns} run{overRuns === 1 ? "" : "s"}
                                  </span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedOvers((prev) => ({
                                      ...prev,
                                      [group.key]: !isExpanded,
                                    }))
                                  }
                                  aria-expanded={isExpanded}
                                  className="flex min-h-[40px] w-full items-center justify-between bg-[var(--kb-paper)] px-3.5 py-2 text-left text-xs font-bold uppercase tracking-wider text-[var(--kb-ink)] hover:bg-[var(--kb-wash)]/40"
                                >
                                  <span className="flex items-center gap-1.5">
                                    {isExpanded ? (
                                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                    Innings {group.innings} · Over {group.over}
                                  </span>
                                  <span className="kb-tabular text-[var(--kb-secondary)]">
                                    {overRuns} run{overRuns === 1 ? "" : "s"} · {group.balls.length}{" "}
                                    balls
                                  </span>
                                </button>
                              )}

                              {isExpanded ? (
                                <ul className="divide-y divide-[var(--kb-rule)]">
                                  {group.balls.map((ball, idx) => {
                                    const isLatest = groupIdx === 0 && idx === 0;
                                    const animClass =
                                      isLatest && !isHistoricalQuery && !reducedMotion && !dataSaver
                                        ? ball.isWicket
                                          ? "kb-animate-wicket"
                                          : ball.batRuns === 6
                                            ? "kb-animate-six"
                                            : ball.batRuns === 4
                                              ? "kb-animate-four"
                                              : "kb-animate-delivery"
                                        : "";
                                    return (
                                      <li
                                        key={ball.seq}
                                        className={`flex items-start gap-3 px-3.5 py-2.5 ${
                                          isLatest
                                            ? "border-l-[3px] border-l-[var(--kb-marker)]"
                                            : ""
                                        } ${animClass}`}
                                      >
                                        <div className="shrink-0 pt-0.5">
                                          <span className="kb-tabular font-mono text-xs font-bold text-[var(--kb-ink-secondary)]">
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
                                          highlightLatest={groupIdx === 0 && idx === 0}
                                        />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-sm font-medium text-[var(--kb-ink)]">
                                            {describeFactualDelivery(ball)}
                                          </p>
                                          <p className="kb-tabular mt-0.5 text-xs text-[var(--kb-ink-secondary)]">
                                            {ball.score.runs}/{ball.score.wickets} (
                                            {ball.score.overs})
                                            <span className="ml-2 font-mono text-[11px] opacity-75">
                                              · Ball #{ball.seq}
                                            </span>
                                          </p>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        title="No deliveries committed yet"
                        description="Waiting for the simulator to commit the opening delivery."
                      />
                    )}
                  </section>
                </div>

                {/* Right Interactive Rail (~35%): Predictions, Ask AI, Fan Chat, Innings Summary, Latest Wicket, Links */}
                <aside aria-label="Match context" className="space-y-4 lg:col-span-4">
                  <div id="predict-card">
                    {isHistoricalQuery ? (
                      <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                        <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                          Over Prediction
                        </h2>
                        <p className="mt-2 text-xs text-[var(--kb-secondary)]">
                          Predictions are unavailable while viewing a historical snapshot. Return to
                          live play to submit picks.
                        </p>
                      </div>
                    ) : (
                      <PredictionWidget matchId={matchId} />
                    )}
                  </div>

                  {isDesktop ? <MatchAskWidget matchId={matchId} /> : null}
                  {isDesktop ? <MatchChatWidget matchId={matchId} /> : null}

                  <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                    <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                      Innings Summary
                    </h2>
                    <div className="mt-2 space-y-1 text-sm">
                      <p className="kb-tabular font-semibold text-[var(--kb-ink)]">
                        {match.battingTeam} · {match.score.runs}/{match.score.wickets} (
                        {match.score.overs} ov)
                      </p>
                      {currentInningsCard ? (
                        <p className="text-xs text-[var(--kb-ink-secondary)]">
                          Extras: {currentInningsCard.extras.total} (b{" "}
                          {currentInningsCard.extras.byes}, lb {currentInningsCard.extras.legByes},
                          w {currentInningsCard.extras.wides}, nb{" "}
                          {currentInningsCard.extras.noBalls})
                          {currentInningsCard.score.legalBalls !== match.score.legalBalls
                            ? ` · Through ${currentInningsCard.score.overs} ov`
                            : ""}
                        </p>
                      ) : (
                        <p className="text-xs text-[var(--kb-ink-secondary)]">
                          Extras update as deliveries are recorded.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                    <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                      Latest Wicket
                    </h2>
                    {latestWicket ? (
                      <div className="mt-2 space-y-1 text-sm">
                        <p className="font-semibold text-[var(--kb-ink)]">
                          {latestWicket.wicketNumber}-{latestWicket.runs} · {latestWicket.batter}
                        </p>
                        <p className="text-xs text-[var(--kb-ink-secondary)]">
                          Over {latestWicket.overs} ·{" "}
                          <Link
                            href={`/matches/${encodeURIComponent(matchId)}/commentary?cycleId=${match.cycleId}&seq=${latestWicket.seq}`}
                            className="font-semibold text-[var(--kb-link)] hover:underline"
                          >
                            Ball #{latestWicket.seq}
                          </Link>
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-[var(--kb-ink-secondary)]">
                        No wickets fallen in this innings yet.
                      </p>
                    )}
                  </div>

                  <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-3">
                    <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink-secondary)]">
                      Match Centre
                    </h2>
                    <div className="flex flex-col gap-2">
                      <Link
                        href={`/matches/${encodeURIComponent(matchId)}/scorecard`}
                        className="inline-flex min-h-[40px] items-center justify-between rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                      >
                        <span>Full Batting &amp; Bowling Scorecard</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                      <Link
                        href={`/matches/${encodeURIComponent(matchId)}/commentary`}
                        className="inline-flex min-h-[40px] items-center justify-between rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                      >
                        <span>Over-by-Over Commentary &amp; Filters</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                      <Link
                        href="/matches"
                        className="inline-flex min-h-[40px] items-center justify-between rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] px-3 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
                      >
                        <span>All Matches &amp; Recent Matches</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                </aside>
              </div>
            </>
          ) : null}
        </main>
      </PageContainer>

      <MobileBottomNav
        matchId={matchId}
        activeSheet={mobileSheet}
        onOpenAsk={() => setMobileSheet((s) => (s === "ask" ? null : "ask"))}
        onOpenChat={() => setMobileSheet((s) => (s === "chat" ? null : "chat"))}
      />

      {!isDesktop ? (
        <>
          <MobileSheet
            open={mobileSheet === "ask"}
            onClose={() => setMobileSheet(null)}
            title="Ask AI"
            subtitle={
              match
                ? `${match.battingTeam} ${match.score.runs}/${match.score.wickets} (${match.score.overs} ov)`
                : undefined
            }
          >
            <MatchAskWidget matchId={matchId} compact onExpandClick={() => setMobileSheet(null)} />
          </MobileSheet>

          <MobileSheet
            open={mobileSheet === "chat"}
            onClose={() => setMobileSheet(null)}
            title="Fan Chat"
            subtitle={
              match
                ? `${match.battingTeam} ${match.score.runs}/${match.score.wickets} (${match.score.overs} ov)`
                : undefined
            }
          >
            <MatchChatWidget matchId={matchId} compact onExpandClick={() => setMobileSheet(null)} />
          </MobileSheet>
        </>
      ) : null}
    </div>
  );
}
