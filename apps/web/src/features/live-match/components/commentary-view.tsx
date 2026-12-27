"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { Badge, BallChip, Button, EmptyState, PageContainer, SectionHeader } from "@krikbuzz/ui";

import {
  fetchMatchCommentaryApi,
  fetchMatchCyclesApi,
  type CommentaryFilterOption,
  type CommentaryItem,
  type MatchCycleSummaryItem,
} from "../api/matches.api";
import { useLiveMatchStore } from "../stores/live-match.store";

const FILTER_OPTIONS: Array<{ value: CommentaryFilterOption; label: string }> = [
  { value: "all", label: "All" },
  { value: "wickets", label: "Wickets" },
  { value: "boundaries", label: "Boundaries" },
  { value: "sixes", label: "Sixes" },
  { value: "fours", label: "Fours" },
  { value: "extras", label: "Extras" },
];

export function CommentaryView({ matchId }: { matchId: string }) {
  const searchParams = useSearchParams();
  const queryCycle = searchParams.get("cycleId");
  const highlightSeq = searchParams.get("seq") ? Number(searchParams.get("seq")) : null;
  const initialCycleId = queryCycle && /^\d+$/.test(queryCycle) ? Number(queryCycle) : undefined;

  const liveMatch = useLiveMatchStore((s) => s.match);
  const recentBalls = useLiveMatchStore((s) => s.recentBalls);
  const appliedSeq = useLiveMatchStore((s) => s.appliedSeq);
  const commentaryOverrides = useLiveMatchStore((s) => s.commentaryOverrides);

  const [selectedCycleId, setSelectedCycleId] = useState<number | undefined>(initialCycleId);
  const [selectedInnings, setSelectedInnings] = useState<1 | 2 | undefined>(undefined);
  const [filter, setFilter] = useState<CommentaryFilterOption>("all");

  const [cycles, setCycles] = useState<MatchCycleSummaryItem[]>([]);
  const [items, setItems] = useState<CommentaryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingNewCount, setPendingNewCount] = useState(0);

  const isNearTopRef = useRef(true);
  const lastLoadedSeqRef = useRef(0);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);
  const inFlightCursorRef = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchMatchCyclesApi(matchId, 20, controller.signal)
      .then((res) => setCycles(res.cycles))
      .catch(() => {});
    return () => controller.abort();
  }, [matchId]);

  useEffect(() => {
    const onScroll = () => {
      isNearTopRef.current = window.scrollY < 180;
      if (isNearTopRef.current) {
        setPendingNewCount(0);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const loadInitial = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      setPendingNewCount(0);
      try {
        const res = await fetchMatchCommentaryApi(
          matchId,
          {
            cycleId: selectedCycleId,
            innings: selectedInnings,
            filter,
            limit: 25,
          },
          signal,
        );
        if (signal?.aborted) return;
        setItems(res.items);
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
        lastLoadedSeqRef.current = res.items[0]?.seq ?? 0;
      } catch (err) {
        if (!signal?.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load commentary.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [matchId, selectedCycleId, selectedInnings, filter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitial(controller.signal);
    return () => controller.abort();
  }, [loadInitial]);

  // Merge new live balls seamlessly without stealing scroll position when reading older overs
  useEffect(() => {
    const isViewingLive =
      selectedCycleId === undefined ||
      (liveMatch !== null && selectedCycleId === liveMatch.cycleId);
    if (!isViewingLive || recentBalls.length === 0) return;

    const latestBall = recentBalls[0];
    if (!latestBall || latestBall.seq <= lastLoadedSeqRef.current) return;

    const matchesInnings = !selectedInnings || latestBall.innings === selectedInnings;
    const matchesFilter =
      filter === "all" ||
      (filter === "wickets" && latestBall.isWicket) ||
      (filter === "boundaries" && (latestBall.batRuns === 4 || latestBall.batRuns === 6)) ||
      (filter === "sixes" && latestBall.batRuns === 6) ||
      (filter === "fours" && latestBall.batRuns === 4) ||
      (filter === "extras" && latestBall.extraType !== null);

    if (!matchesInnings || !matchesFilter) return;

    lastLoadedSeqRef.current = latestBall.seq;
    const newItem: CommentaryItem = {
      matchId: latestBall.matchId,
      cycleId: latestBall.cycleId,
      innings: latestBall.innings,
      seq: latestBall.seq,
      over: latestBall.over,
      ball: latestBall.ball,
      deliveryInOver: latestBall.deliveryInOver,
      oversDisplay: latestBall.score.overs,
      striker: latestBall.striker,
      nonStriker: latestBall.nonStriker,
      bowler: latestBall.bowler,
      runs: latestBall.runs,
      batRuns: latestBall.batRuns,
      extras: latestBall.extras,
      extraType: latestBall.extraType,
      isLegal: latestBall.isLegal,
      isWicket: latestBall.isWicket,
      dismissalText: latestBall.dismissal
        ? `${latestBall.dismissal.batter} (${latestBall.dismissal.kind.replace("_", " ")})`
        : null,
      factualLine: latestBall.isWicket
        ? `WICKET! ${latestBall.dismissal?.batter ?? latestBall.striker} — ${latestBall.bowler} to ${latestBall.striker}.`
        : latestBall.extraType === "wide"
          ? `Wide ball. ${latestBall.extras} extra run${latestBall.extras === 1 ? "" : "s"} added off ${latestBall.bowler}.`
          : latestBall.extraType === "no_ball"
            ? `No-ball! ${latestBall.runs} run${latestBall.runs === 1 ? "" : "s"} off ${latestBall.bowler}.`
            : `${latestBall.bowler} to ${latestBall.striker}, ${latestBall.batRuns === 6 ? "SIX!" : latestBall.batRuns === 4 ? "FOUR." : latestBall.batRuns === 0 ? "no run." : `${latestBall.batRuns} run${latestBall.batRuns === 1 ? "" : "s"}.`}`,
      aiLine: null,
      aiStatus: null,
      score: {
        runs: latestBall.score.runs,
        wickets: latestBall.score.wickets,
        legalBalls: latestBall.score.legalBalls,
        overs: latestBall.score.overs,
      },
      timestamp: latestBall.timestamp,
    };

    if (isNearTopRef.current) {
      setItems((prev) => (prev.some((i) => i.seq === newItem.seq) ? prev : [newItem, ...prev]));
    } else {
      setPendingNewCount((c) => c + 1);
    }
  }, [appliedSeq, recentBalls, selectedCycleId, selectedInnings, filter, liveMatch]);

  const loadOlder = useCallback(async () => {
    if (!nextCursor || loadingMore || inFlightCursorRef.current === nextCursor) return;
    inFlightCursorRef.current = nextCursor;
    setLoadingMore(true);
    try {
      const res = await fetchMatchCommentaryApi(matchId, {
        cycleId: selectedCycleId,
        innings: selectedInnings,
        filter,
        cursor: nextCursor,
        limit: 25,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.seq));
        return [...prev, ...res.items.filter((i) => !seen.has(i.seq))];
      });
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } finally {
      inFlightCursorRef.current = null;
      setLoadingMore(false);
    }
  }, [filter, loadingMore, matchId, nextCursor, selectedCycleId, selectedInnings]);

  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || !hasMore || loading || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadOlder();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, loadOlder]);

  // Group deliveries by (innings, over)
  const overGroups = useMemo(() => {
    const groups: Array<{
      key: string;
      innings: 1 | 2;
      over: number;
      bowler: string;
      runs: number;
      wickets: number;
      endScore: CommentaryItem["score"];
      deliveries: CommentaryItem[];
    }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();

    for (const item of items) {
      const key = `${item.innings}:${item.over}`;
      let group = byKey.get(key);
      if (!group) {
        group = {
          key,
          innings: item.innings,
          over: item.over,
          bowler: item.bowler,
          runs: 0,
          wickets: 0,
          endScore: item.score,
          deliveries: [],
        };
        byKey.set(key, group);
        groups.push(group);
      }
      group.deliveries.push(item);
      group.runs += item.runs;
      if (item.isWicket) group.wickets += 1;
    }
    return groups;
  }, [items]);

  const jumpToLatest = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setPendingNewCount(0);
    void loadInitial();
  };

  return (
    <PageContainer className="space-y-6 py-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader
          title="Factual Commentary Timeline"
          subtitle="Immediate delivery-by-delivery facts from persisted match history."
          accentRule
        />

        <div className="flex flex-wrap items-center gap-2">
          {cycles.length > 0 ? (
            <select
              aria-label="Select match cycle"
              value={selectedCycleId ?? ""}
              onChange={(e) =>
                setSelectedCycleId(e.target.value ? Number(e.target.value) : undefined)
              }
              className="min-h-[38px] rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2.5 text-sm text-[var(--kb-ink)]"
            >
              <option value="">Current Live Cycle</option>
              {cycles.map((c) => (
                <option key={c.cycleId} value={c.cycleId}>
                  Cycle {c.cycleId} ({c.status === "completed" ? "Completed" : "Live"})
                </option>
              ))}
            </select>
          ) : null}

          <select
            aria-label="Filter by innings"
            value={selectedInnings ?? ""}
            onChange={(e) =>
              setSelectedInnings(
                e.target.value === "1" ? 1 : e.target.value === "2" ? 2 : undefined,
              )
            }
            className="min-h-[38px] rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-2.5 text-sm text-[var(--kb-ink)]"
          >
            <option value="">All Innings</option>
            <option value="1">1st Innings</option>
            <option value="2">2nd Innings</option>
          </select>
        </div>
      </div>

      {/* Filter Bar */}
      <div role="group" aria-label="Commentary filters" className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            aria-pressed={filter === opt.value}
            onClick={() => setFilter(opt.value)}
            className={`min-h-[38px] rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)] ${
              filter === opt.value
                ? "border-[var(--kb-pitch)] bg-[var(--kb-pitch)] text-white"
                : "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink-secondary)] hover:text-[var(--kb-ink)]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {pendingNewCount > 0 ? (
        <div className="sticky top-14 z-30 flex justify-center">
          <Button variant="primary" onClick={jumpToLatest}>
            {pendingNewCount} new {pendingNewCount === 1 ? "ball" : "balls"} · Jump to latest
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-32 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
          <div className="h-32 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load commentary"
          description={error}
          action={
            <Button variant="primary" onClick={() => void loadInitial()}>
              Retry
            </Button>
          }
        />
      ) : overGroups.length === 0 ? (
        <EmptyState
          title="No deliveries match this filter"
          description="Try switching back to All deliveries or another innings."
        />
      ) : (
        <div className="space-y-6">
          {overGroups.map((group, idx) => {
            const isCurrentOver =
              idx === 0 &&
              liveMatch !== null &&
              group.innings === liveMatch.innings &&
              group.over === liveMatch.over;
            return (
              <section
                key={group.key}
                className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--kb-rule)] px-4 py-2.5 ${
                    isCurrentOver
                      ? "border-l-4 border-l-[var(--kb-marker)] bg-[#FFF8F0]"
                      : "bg-[var(--kb-paper)]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold uppercase tracking-wide text-[var(--kb-ink)]">
                      Innings {group.innings} · Over {group.over}
                    </span>
                    {isCurrentOver ? <Badge tone="neutral">Current Over</Badge> : null}
                  </div>
                  <div className="text-xs font-medium tabular-nums text-[var(--kb-ink-secondary)]">
                    {group.runs} runs · {group.wickets} wkt · Score {group.endScore.runs}/
                    {group.endScore.wickets}
                  </div>
                </div>

                <ul className="divide-y divide-[var(--kb-rule)] border-l-2 border-l-[var(--kb-rule)] ml-4">
                  {group.deliveries.map((d) => {
                    const isHighlighted = highlightSeq === d.seq;
                    return (
                      <li
                        key={d.seq}
                        id={`ball-${d.seq}`}
                        className={`flex items-start gap-3 px-4 py-3 ${
                          isHighlighted ? "bg-[var(--kb-wash)]" : ""
                        }`}
                      >
                        <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                          <span className="text-xs font-bold tabular-nums text-[var(--kb-ink-secondary)]">
                            {d.oversDisplay}
                          </span>
                          <BallChip
                            ball={{
                              seq: d.seq,
                              runs: d.runs,
                              batRuns: d.batRuns,
                              extras: d.extras,
                              extraType: d.extraType,
                              isLegal: d.isLegal,
                              isWicket: d.isWicket,
                              dismissalKind: null,
                            }}
                            highlightLatest={isHighlighted}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm text-[var(--kb-ink)]">
                            {commentaryOverrides[d.seq]?.line ?? d.aiLine ?? d.factualLine}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--kb-ink-secondary)]">
                            <span>Seq #{d.seq}</span>
                            <span>Attempt {d.deliveryInOver}</span>
                            {!d.isLegal ? <Badge tone="neutral">Illegal</Badge> : null}
                            <span className="tabular-nums">
                              {d.score.runs}/{d.score.wickets}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          {hasMore ? (
            <div ref={loadMoreSentinelRef} className="flex justify-center pt-1">
              <Button
                variant="secondary"
                onClick={() => void loadOlder()}
                disabled={loadingMore}
                className="min-h-[40px] px-4 text-sm"
              >
                {loadingMore ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{loadingMore ? "Loading older deliveries…" : "Load older deliveries"}</span>
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </PageContainer>
  );
}
