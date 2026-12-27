"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BallSchema, parseWsFrame } from "@krikbuzz/contracts";
import { fetchMatchApi, fetchMatchBallsApi, fetchMatchScorecardApi } from "../api/matches.api";
import { readMatchCheckpoint, writeMatchCheckpoint } from "../storage/match-checkpoint";
import { useLiveMatchStore, type MatchStateSyncPayload } from "../stores/live-match.store";

const STALE_THRESHOLD_MS = 5000;

export function useLiveMatch(matchId = "demo") {
  const match = useLiveMatchStore((s) => s.match);
  const scorecard = useLiveMatchStore((s) => s.scorecard);
  const recentBalls = useLiveMatchStore((s) => s.recentBalls);
  const appliedSeq = useLiveMatchStore((s) => s.appliedSeq);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);
  const freeHit = useLiveMatchStore((s) => s.freeHit);
  const resultBanner = useLiveMatchStore((s) => s.resultBanner);
  const lastUpdatedAt = useLiveMatchStore((s) => s.lastUpdatedAt);
  const errorMessage = useLiveMatchStore((s) => s.errorMessage);

  const [retryEpoch, setRetryEpoch] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);
  const generationRef = useRef(0);

  const retry = useCallback(() => {
    reconnectAttemptRef.current = 0;
    setRetryEpoch((v) => v + 1);
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    const generation = ++generationRef.current;
    const abortController = new AbortController();

    function persistCheckpoint() {
      const st = useLiveMatchStore.getState();
      if (!st.match || st.match.id !== matchId) return;
      void writeMatchCheckpoint({
        schemaVersion: 1,
        matchId,
        cycleId: st.match.cycleId,
        lastSeq: st.appliedSeq,
        match: st.match,
        recentBalls: st.recentBalls,
        freeHit: st.freeHit,
        updatedAt: st.lastUpdatedAt ?? Date.now(),
      });
    }

    async function refreshScorecard(cycleId?: number) {
      try {
        const sc = await fetchMatchScorecardApi(matchId, cycleId, abortController.signal);
        if (!unmountedRef.current) {
          useLiveMatchStore.getState().setScorecard(sc);
        }
      } catch {
        // Non-fatal; scoreboard remains live from WS
      }
    }

    async function recoverGap(fromSeq: number) {
      try {
        useLiveMatchStore.getState().setFeedStatus("catching_up");
        const res = await fetchMatchBallsApi(matchId, fromSeq, abortController.signal);
        for (const ball of res.balls) {
          useLiveMatchStore.getState().applyBall(ball);
        }
        useLiveMatchStore.getState().setFeedStatus("live");
        void refreshScorecard();
      } catch {
        useLiveMatchStore.getState().setFeedStatus("reconnecting");
      }
    }

    function connectSocket(sinceSeq: number) {
      if (unmountedRef.current) return;
      if (typeof window === "undefined") return;

      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close(1000, "Replacing connection");
        wsRef.current = null;
      }

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsOrigin = process.env.NEXT_PUBLIC_WS_ORIGIN || `${protocol}//${window.location.host}`;
      const wsUrl = `${wsOrigin}/ws?matchId=${encodeURIComponent(matchId)}&since=${sinceSeq}`;

      useLiveMatchStore
        .getState()
        .setFeedStatus(reconnectAttemptRef.current > 0 ? "reconnecting" : "connecting");

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        let rawObj: Record<string, unknown> | null = null;
        try {
          rawObj = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        // Handle additive match_state sync event before strict 13-event decoder
        if (rawObj && rawObj.type === "match_state") {
          useLiveMatchStore
            .getState()
            .applyMatchStateSync(rawObj as unknown as MatchStateSyncPayload);
          return;
        }

        const decoded = parseWsFrame(event.data);
        if (decoded.kind !== "known") return;
        if (generation !== generationRef.current || unmountedRef.current) return;
        const evt = decoded.event;

        if (evt.type === "ball") {
          const validBall = BallSchema.safeParse(evt);
          if (!validBall.success) return;
          const currentSeq = useLiveMatchStore.getState().appliedSeq;
          if (validBall.data.seq > currentSeq + 1 && currentSeq > 0) {
            void recoverGap(currentSeq);
            return;
          }
          useLiveMatchStore.getState().applyBall(validBall.data);
          useLiveMatchStore.getState().setFeedStatus("live");
          persistCheckpoint();
          if (
            validBall.data.isWicket ||
            validBall.data.ball === 6 ||
            validBall.data.seq % 6 === 0
          ) {
            void refreshScorecard(validBall.data.cycleId);
          }
        } else if (evt.type === "sync_complete") {
          reconnectAttemptRef.current = 0;
          useLiveMatchStore.getState().setFeedStatus("live");
        } else if (evt.type === "heartbeat") {
          // Heartbeat confirms transport liveness only; never overwrites appliedSeq or lastUpdatedAt
          useLiveMatchStore.setState({ lastHeartbeatAt: Date.now() });
        } else if (evt.type === "match_complete") {
          useLiveMatchStore.getState().setResultBanner(evt.result.marginText);
          useLiveMatchStore.getState().bumpPredictionVersion();
        } else if (evt.type === "match_started") {
          useLiveMatchStore.getState().setResultBanner(null);
          void refreshScorecard(evt.cycleId);
          useLiveMatchStore.getState().bumpPredictionVersion();
        } else if (evt.type === "prediction_locked" || evt.type === "over_complete") {
          useLiveMatchStore.getState().bumpPredictionVersion();
        } else if (evt.type === "leaderboard") {
          useLiveMatchStore.getState().bumpLeaderboardRevision(evt.revision);
          useLiveMatchStore.getState().bumpPredictionVersion();
        } else if (evt.type === "chat") {
          useLiveMatchStore.getState().applyChatEvent(evt.message);
        } else if (evt.type === "chat_removed") {
          useLiveMatchStore.getState().removeChatMessage(evt.messageId);
        } else if (evt.type === "commentary") {
          useLiveMatchStore.getState().applyCommentaryEvent({
            ballSeq: evt.ballSeq,
            line: evt.line,
            status: evt.status,
          });
        } else if (evt.type === "innings_summary") {
          useLiveMatchStore.getState().applyInningsSummaryEvent({
            cycleId: evt.cycleId,
            innings: evt.innings,
            status: "ready",
            paragraph: evt.paragraph,
            highlights: evt.highlights,
          });
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          useLiveMatchStore.getState().setFeedStatus("offline");
          return;
        }
        useLiveMatchStore.getState().setFeedStatus("reconnecting");
        const attempt = reconnectAttemptRef.current;
        reconnectAttemptRef.current = Math.min(attempt + 1, 6);
        const delay =
          Math.min(10_000, 500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 400);
        reconnectTimerRef.current = setTimeout(() => {
          const cursor = useLiveMatchStore.getState().appliedSeq;
          connectSocket(cursor);
        }, delay);
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    }

    async function bootstrap() {
      try {
        const checkpoint = await readMatchCheckpoint(matchId);
        if (unmountedRef.current || generation !== generationRef.current) return;
        if (checkpoint) {
          useLiveMatchStore
            .getState()
            .hydrateCheckpoint(
              checkpoint.match,
              checkpoint.recentBalls,
              checkpoint.freeHit,
              checkpoint.updatedAt,
            );
        }

        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          useLiveMatchStore.getState().setFeedStatus("offline");
          return;
        }

        useLiveMatchStore.getState().setFeedStatus(checkpoint ? "catching_up" : "connecting");
        const snapshot = await fetchMatchApi(matchId, abortController.signal);
        const recentSince = Math.max(0, snapshot.lastSeq - 24);
        const [ballsRes, scorecardRes] = await Promise.all([
          fetchMatchBallsApi(matchId, recentSince, abortController.signal),
          fetchMatchScorecardApi(matchId, snapshot.cycleId, abortController.signal).catch(
            () => null,
          ),
        ]);
        if (unmountedRef.current || generation !== generationRef.current) return;
        useLiveMatchStore.getState().initializeSnapshot(snapshot, ballsRes.balls, scorecardRes);
        persistCheckpoint();
        connectSocket(useLiveMatchStore.getState().appliedSeq);
      } catch (err) {
        if (unmountedRef.current || abortController.signal.aborted) return;
        useLiveMatchStore
          .getState()
          .setError(err instanceof Error ? err.message : "Unable to load live match.");
      }
    }

    void bootstrap();

    const handleOnline = () => {
      const cursor = useLiveMatchStore.getState().appliedSeq;
      reconnectAttemptRef.current = 0;
      connectSocket(cursor);
    };
    const handleOffline = () => {
      useLiveMatchStore.getState().setFeedStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const staleTimer = setInterval(() => {
      const st = useLiveMatchStore.getState();
      if (
        st.feedStatus === "live" &&
        st.lastUpdatedAt !== null &&
        Date.now() - st.lastUpdatedAt > STALE_THRESHOLD_MS
      ) {
        st.setFeedStatus("delayed");
      }
    }, 3000);

    return () => {
      unmountedRef.current = true;
      abortController.abort();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(staleTimer);
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close(1000, "Component unmounted");
        wsRef.current = null;
      }
    };
  }, [matchId, retryEpoch]);

  return {
    match,
    scorecard,
    recentBalls,
    appliedSeq,
    feedStatus,
    freeHit,
    resultBanner,
    lastUpdatedAt,
    errorMessage,
    retry,
  };
}
