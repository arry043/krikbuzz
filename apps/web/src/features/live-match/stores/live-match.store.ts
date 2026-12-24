import { create } from "zustand";
import type { Ball, MatchSummary, ScorecardResponse } from "@krikbuzz/contracts";
import type { LiveFeedStatus } from "@krikbuzz/ui";

export interface MatchStateSyncPayload {
  type: "match_state";
  matchId: string;
  cycleId: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  battingTeam: string;
  bowlingTeam: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  freeHit: boolean;
  target: number | null;
  requiredRunRate: number | null;
  score: MatchSummary["score"];
  predictionWindow: MatchSummary["predictionWindow"];
  updatedAt: string;
}

export interface LiveMatchStoreState {
  matchId: string | null;
  match: MatchSummary | null;
  scorecard: ScorecardResponse | null;
  recentBalls: Ball[];
  appliedSeq: number;
  feedStatus: LiveFeedStatus;
  freeHit: boolean;
  resultBanner: string | null;
  lastUpdatedAt: number | null;
  lastHeartbeatAt: number | null;
  errorMessage: string | null;
  setFeedStatus: (status: LiveFeedStatus) => void;
  setError: (message: string) => void;
  setScorecard: (scorecard: ScorecardResponse) => void;
  hydrateCheckpoint: (
    snapshot: MatchSummary,
    recentBalls: Ball[],
    freeHit: boolean,
    updatedAt: number,
  ) => void;
  initializeSnapshot: (
    snapshot: MatchSummary,
    recentBalls: Ball[],
    scorecard: ScorecardResponse | null,
  ) => void;
  applyBall: (ball: Ball) => void;
  applyMatchStateSync: (sync: MatchStateSyncPayload) => void;
  setResultBanner: (text: string | null) => void;
}

const MAX_RECENT_BALLS = 60;

export const useLiveMatchStore = create<LiveMatchStoreState>((set) => ({
  matchId: null,
  match: null,
  scorecard: null,
  recentBalls: [],
  appliedSeq: 0,
  feedStatus: "connecting",
  freeHit: false,
  resultBanner: null,
  lastUpdatedAt: null,
  lastHeartbeatAt: null,
  errorMessage: null,

  setFeedStatus: (feedStatus) => set({ feedStatus }),

  setError: (errorMessage) =>
    set((state) => ({
      errorMessage,
      feedStatus: state.match ? state.feedStatus : "delayed",
    })),

  hydrateCheckpoint: (snapshot, recentBalls, freeHit, updatedAt) =>
    set((state) => {
      if (state.match && snapshot.lastSeq <= state.appliedSeq) {
        return state;
      }
      return {
        matchId: snapshot.id,
        match: snapshot,
        recentBalls: [...recentBalls].sort((a, b) => b.seq - a.seq).slice(0, MAX_RECENT_BALLS),
        appliedSeq: snapshot.lastSeq,
        freeHit,
        lastUpdatedAt: updatedAt,
        errorMessage: null,
      };
    }),

  setScorecard: (scorecard) =>
    set((state) => {
      if (
        state.scorecard &&
        scorecard.lastSeq < state.scorecard.lastSeq &&
        scorecard.cycleId === state.scorecard.cycleId
      ) {
        return state;
      }
      return { scorecard };
    }),

  initializeSnapshot: (snapshot, recentBalls, scorecard) =>
    set((state) => {
      if (state.match && snapshot.lastSeq < state.appliedSeq) {
        return state;
      }
      const deduped = [...recentBalls].sort((a, b) => b.seq - a.seq).slice(0, MAX_RECENT_BALLS);
      return {
        matchId: snapshot.id,
        match: snapshot,
        scorecard: scorecard ?? state.scorecard,
        recentBalls: deduped.length > 0 ? deduped : state.recentBalls,
        appliedSeq: snapshot.lastSeq,
        lastUpdatedAt: Date.now(),
        errorMessage: null,
      };
    }),

  applyBall: (ball) =>
    set((state) => {
      if (ball.seq <= state.appliedSeq) {
        return state;
      }

      const existingMatch = state.match;
      const updatedMatch: MatchSummary | null = existingMatch
        ? {
            ...existingMatch,
            cycleId: ball.cycleId,
            lastSeq: ball.seq,
            innings: ball.innings,
            over: ball.over,
            striker: ball.striker,
            nonStriker: ball.nonStriker,
            bowler: ball.bowler,
            score: ball.score,
            updatedAt: ball.timestamp,
          }
        : null;

      const filtered = state.recentBalls.filter((b) => b.seq !== ball.seq);
      const nextRecent = [ball, ...filtered].slice(0, MAX_RECENT_BALLS);

      return {
        match: updatedMatch,
        recentBalls: nextRecent,
        appliedSeq: ball.seq,
        lastUpdatedAt: Date.now(),
        errorMessage: null,
      };
    }),

  applyMatchStateSync: (sync) =>
    set((state) => {
      if (sync.seq < state.appliedSeq || !state.match) {
        return state;
      }
      return {
        freeHit: sync.freeHit,
        match: {
          ...state.match,
          cycleId: sync.cycleId,
          lastSeq: sync.seq,
          innings: sync.innings,
          over: sync.over,
          battingTeam: sync.battingTeam,
          bowlingTeam: sync.bowlingTeam,
          striker: sync.striker,
          nonStriker: sync.nonStriker,
          bowler: sync.bowler,
          target: sync.target,
          requiredRunRate: sync.requiredRunRate,
          score: sync.score,
          predictionWindow: sync.predictionWindow,
          updatedAt: sync.updatedAt,
        },
        lastUpdatedAt: Date.now(),
      };
    }),

  setResultBanner: (resultBanner) => set({ resultBanner }),
}));
