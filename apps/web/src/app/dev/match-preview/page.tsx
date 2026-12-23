"use client";

import Link from "next/link";
import { useState } from "react";
import { BarChart3, MessageSquare, Radio, Sparkles, Target } from "lucide-react";
import type { PredictionBucket, PredictionStatus } from "@krikbuzz/contracts";
import {
  Alert,
  AppHeader,
  AppShell,
  AskInput,
  Badge,
  BrandLogo,
  Button,
  ChatComposer,
  ChatMessage,
  CommentaryTimeline,
  CompactScoreHeader,
  DesktopNavigation,
  LeaderboardRow,
  MatchSelector,
  MobileBottomNavigation,
  OverStrip,
  PanelHeader,
  PlayerLedger,
  PredictionPanel,
  ScoreHeader,
  Switch,
  type BallChipItem,
  type LiveFeedStatus,
  type NavItem,
} from "@krikbuzz/ui";

import {
  HINDI_COMMENTARY_LINES,
  INITIAL_MATCH_PREVIEW_FIXTURE,
  LONG_NAMES_FIXTURE,
  PREVIEW_LEADERBOARD,
  type PreviewFixtureState,
} from "@/features/dev/match-preview-fixtures";

export default function MatchPreviewPage() {
  const [fixture, setFixture] = useState<PreviewFixtureState>(INITIAL_MATCH_PREVIEW_FIXTURE);
  const [feedStatus, setFeedStatus] = useState<LiveFeedStatus>("live");
  const [windowStatus, setWindowStatus] = useState<"open" | "locked" | "closed">("open");
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket | null>(null);
  const [receipt, setReceipt] = useState<{
    bucket: PredictionBucket;
    status: PredictionStatus;
    points: number | null;
    actualRuns?: number | null;
  } | null>(null);
  const [hindiMode, setHindiMode] = useState(false);
  const [longNamesMode, setLongNamesMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [stickyPreview, setStickyPreview] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [askDraft, setAskDraft] = useState("");

  const activeFixture = longNamesMode ? LONG_NAMES_FIXTURE : fixture;

  const appendPreviewBall = (ball: Omit<BallChipItem, "seq">, line: string) => {
    setFixture((prev) => {
      const nextSeq = (prev.overBalls[prev.overBalls.length - 1]?.seq ?? 3121) + 1;
      const nextLegalBalls = ball.isLegal ? prev.legalBalls + 1 : prev.legalBalls;
      const nextRuns = prev.runs + ball.runs;
      const nextWickets = ball.isWicket ? Math.min(10, prev.wickets + 1) : prev.wickets;
      const overs = `${Math.floor(nextLegalBalls / 6)}.${nextLegalBalls % 6}`;
      const runRate =
        nextLegalBalls > 0 ? Number(((6 * nextRuns) / nextLegalBalls).toFixed(2)) : null;
      const newBall: BallChipItem = { ...ball, seq: nextSeq };
      return {
        ...prev,
        runs: nextRuns,
        wickets: nextWickets,
        legalBalls: nextLegalBalls,
        overs,
        runRate,
        overBalls: [...prev.overBalls, newBall],
        commentary: [
          {
            ballSeq: nextSeq,
            oversLabel: overs,
            ball: newBall,
            line,
            aiStatus: "pending",
            isLatest: true,
          },
          ...prev.commentary.map((c) => ({ ...c, isLatest: false })),
        ],
      };
    });
  };

  const resetPreview = () => {
    setFixture(INITIAL_MATCH_PREVIEW_FIXTURE);
    setFeedStatus("live");
    setWindowStatus("open");
    setSelectedBucket(null);
    setReceipt(null);
    setHindiMode(false);
    setLongNamesMode(false);
  };

  const navItems: NavItem[] = [
    {
      id: "live",
      label: "Live",
      href: "/dev/match-preview",
      icon: <Radio className="h-5 w-5" aria-hidden="true" />,
      active: true,
    },
    {
      id: "scorecard",
      label: "Scorecard",
      href: "#preview-controls",
      icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "predict",
      label: "Predict",
      href: "#preview-predict",
      icon: <Target className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "chat",
      label: "Chat",
      href: "#preview-chat",
      icon: <MessageSquare className="h-5 w-5" aria-hidden="true" />,
    },
    {
      id: "ask",
      label: "Ask",
      href: "#preview-ask",
      icon: <Sparkles className="h-5 w-5" aria-hidden="true" />,
    },
  ];

  return (
    <div data-motion={reducedMotion ? "reduced" : undefined}>
      {stickyPreview ? (
        <div className="sticky top-0 z-[var(--kb-z-score-strip)]">
          <CompactScoreHeader
            battingTeam={activeFixture.battingTeam}
            runs={activeFixture.runs}
            wickets={activeFixture.wickets}
            overs={activeFixture.overs}
            feedStatus={feedStatus}
            reducedMotion={reducedMotion}
          />
        </div>
      ) : null}

      <AppShell
        header={
          <>
            <AppHeader
              left={
                <>
                  <BrandLogo />
                  <div className="hidden sm:block">
                    <MatchSelector
                      matches={[{ id: "demo", label: "IND vs AUS · Simulated" }]}
                      value="demo"
                    />
                  </div>
                </>
              }
              right={
                <div className="flex items-center gap-2">
                  <Badge tone="amber" className="hidden md:inline-flex">
                    ILLUSTRATIVE PREVIEW
                  </Badge>
                  <Button variant="secondary" asChild className="min-h-[44px] px-3 text-sm">
                    <Link href="/dev/design-system">Tokens</Link>
                  </Button>
                </div>
              }
            />
            <div className="border-b border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3 py-2 sm:hidden">
              <div className="flex items-center justify-between gap-2">
                <MatchSelector
                  matches={[{ id: "demo", label: "IND vs AUS · Simulated" }]}
                  value="demo"
                />
                <Badge tone="amber" className="shrink-0">
                  PREVIEW
                </Badge>
              </div>
            </div>
          </>
        }
        leftRail={
          <div className="space-y-4">
            <DesktopNavigation items={navItems} />
            <div className="border-t border-[var(--kb-rule)] pt-3 text-xs text-[var(--kb-secondary)]">
              <p className="font-bold text-[var(--kb-ink)]">Design Preview Mode</p>
              <p className="mt-1">Static illustrative fixture only. Unavailable in production.</p>
            </div>
          </div>
        }
        rightRail={
          <div className="space-y-6">
            <div id="preview-predict">
              <PredictionPanel
                innings={1}
                over={16}
                windowStatus={windowStatus}
                selectedBucket={selectedBucket}
                onSelectBucket={setSelectedBucket}
                onSubmit={() => {
                  if (!selectedBucket) return;
                  setReceipt({ bucket: selectedBucket, status: "pending", points: null });
                }}
                receipt={receipt}
              />
            </div>

            <section aria-label="Leaderboard preview" className="space-y-2">
              <PanelHeader title="Over Prediction Standings" meta="Cycle 12 · Illustrative" />
              <ul className="border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                {PREVIEW_LEADERBOARD.map((row) => (
                  <LeaderboardRow key={row.rank} {...row} />
                ))}
              </ul>
            </section>

            <section id="preview-chat" aria-label="Chat preview" className="space-y-2">
              <PanelHeader title="Fan Chat Preview" />
              <div className="border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3">
                <ChatMessage
                  authorName="Aarav Mehta"
                  text="Big over coming up for India!"
                  timeLabel="18:02"
                />
                <ChatComposer value={chatDraft} onChange={setChatDraft} onSubmit={() => {}} />
              </div>
            </section>

            <section id="preview-ask" aria-label="Ask preview">
              <AskInput value={askDraft} onChange={setAskDraft} onSubmit={() => {}} />
            </section>
          </div>
        }
        bottomNav={<MobileBottomNavigation items={navItems} />}
      >
        <div className="space-y-4">
          <h1 className="sr-only">India vs Australia — Match Experience Preview</h1>
          <Alert tone="info" title="Illustrative Match Experience Preview">
            Visual design preview using the documented India vs Australia 142/3 (14.4) fixture. Not
            connected to a live simulator.
          </Alert>

          <ScoreHeader
            fixtureTitle={activeFixture.fixtureTitle}
            battingTeam={activeFixture.battingTeam}
            runs={activeFixture.runs}
            wickets={activeFixture.wickets}
            overs={activeFixture.overs}
            runRate={activeFixture.runRate}
            target={activeFixture.target}
            resultText={activeFixture.resultText}
            feedStatus={feedStatus}
            savedAtLabel={feedStatus === "offline" ? "7:42 PM" : undefined}
            reducedMotion={reducedMotion}
          />

          <PlayerLedger batters={activeFixture.batters} bowler={activeFixture.bowler} />

          <OverStrip overNumber={activeFixture.currentOver} balls={activeFixture.overBalls} />

          {/* Mobile/Tablet inline prediction (visible below lg where right rail hides) */}
          <div className="lg:hidden">
            <PredictionPanel
              innings={1}
              over={16}
              windowStatus={windowStatus}
              selectedBucket={selectedBucket}
              onSelectBucket={setSelectedBucket}
              onSubmit={() => {
                if (!selectedBucket) return;
                setReceipt({ bucket: selectedBucket, status: "pending", points: null });
              }}
              receipt={receipt}
            />
          </div>

          <section aria-label="Latest commentary">
            <PanelHeader title="Ball-by-ball Commentary" meta="Newest first · Illustrative" />
            <div className={hindiMode ? "kb-hindi" : undefined} lang={hindiMode ? "hi" : "en"}>
              <CommentaryTimeline
                items={hindiMode ? HINDI_COMMENTARY_LINES : activeFixture.commentary}
              />
            </div>
          </section>

          {/* Interactive Dev-Only State Controls */}
          <section
            id="preview-controls"
            aria-label="Development preview state controls"
            className="space-y-4 border-t border-[var(--kb-rule)] pt-4"
          >
            <PanelHeader
              title="Preview State Controls"
              meta="Dev-only deterministic transitions"
              action={
                <Button
                  variant="secondary"
                  onClick={resetPreview}
                  className="min-h-[44px] px-3 text-sm"
                >
                  Reset Fixture
                </Button>
              }
            />

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 0,
                      batRuns: 0,
                      extras: 0,
                      extraType: null,
                      isLegal: true,
                      isWicket: false,
                    },
                    "Dot ball — defended back down the pitch.",
                  )
                }
              >
                + Dot
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 1,
                      batRuns: 1,
                      extras: 0,
                      extraType: null,
                      isLegal: true,
                      isWicket: false,
                    },
                    "Single pushed into the leg side.",
                  )
                }
              >
                + Single
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 4,
                      batRuns: 4,
                      extras: 0,
                      extraType: null,
                      isLegal: true,
                      isWicket: false,
                    },
                    "Four runs — timed past point!",
                  )
                }
              >
                + Four
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 6,
                      batRuns: 6,
                      extras: 0,
                      extraType: null,
                      isLegal: true,
                      isWicket: false,
                    },
                    "Six runs — launched over deep mid-wicket!",
                  )
                }
              >
                + Six
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 0,
                      batRuns: 0,
                      extras: 0,
                      extraType: null,
                      isLegal: true,
                      isWicket: true,
                      dismissalKind: "caught",
                    },
                    "Wicket! Caught at deep cover.",
                  )
                }
              >
                + Wicket
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 1,
                      batRuns: 0,
                      extras: 1,
                      extraType: "wide",
                      isLegal: false,
                      isWicket: false,
                    },
                    "Wide outside off stump.",
                  )
                }
              >
                + Wide
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  appendPreviewBall(
                    {
                      runs: 5,
                      batRuns: 4,
                      extras: 1,
                      extraType: "no_ball",
                      isLegal: false,
                      isWicket: false,
                    },
                    "No-ball plus four through square leg!",
                  )
                }
              >
                + No-ball
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setWindowStatus("locked");
                }}
              >
                Lock Prediction
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setWindowStatus("closed");
                  setReceipt({
                    bucket: selectedBucket ?? "6-10",
                    status: "settled",
                    points: 10,
                    actualRuns: 8,
                  });
                }}
              >
                Correct (+10)
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setWindowStatus("closed");
                  setReceipt({
                    bucket: selectedBucket ?? "6-10",
                    status: "settled",
                    points: 3,
                    actualRuns: 12,
                  });
                }}
              >
                Adjacent (+3)
              </Button>
              <Button variant="secondary" onClick={() => setFeedStatus("live")}>
                Live
              </Button>
              <Button variant="secondary" onClick={() => setFeedStatus("reconnecting")}>
                Reconnecting
              </Button>
              <Button variant="secondary" onClick={() => setFeedStatus("offline")}>
                Offline
              </Button>
              <Button variant="secondary" onClick={() => setFeedStatus("delayed")}>
                Feed Delayed
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  setFixture((prev) => ({
                    ...prev,
                    resultText: "Innings complete · India 184/6 (20.0)",
                  }))
                }
              >
                Innings Complete
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Switch checked={longNamesMode} onCheckedChange={setLongNamesMode} />
                <span>Long player names</span>
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Switch checked={hindiMode} onCheckedChange={setHindiMode} />
                <span>Hindi commentary</span>
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Switch checked={reducedMotion} onCheckedChange={setReducedMotion} />
                <span>Reduced motion</span>
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Switch checked={stickyPreview} onCheckedChange={setStickyPreview} />
                <span>Show sticky score bar</span>
              </label>
            </div>
          </section>
        </div>
      </AppShell>
    </div>
  );
}
