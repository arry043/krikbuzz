import { create } from "zustand";
import type {
  Ball,
  ChatMessage,
  InningsSummaryResponse,
  MatchSummary,
  ScorecardResponse,
} from "@krikbuzz/contracts";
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
  leaderboardRevision: number;
  predictionVersion: number;
  chatMessages: ChatMessage[];
  chatMatchId: string | null;
  chatNextCursor: string | null;
  chatHasMore: boolean;
  setChatPage: (matchId: string, messages: ChatMessage[], nextCursor: string | null) => void;
  prependChatMessages: (messages: ChatMessage[], nextCursor: string | null) => void;
  commentaryOverrides: Record<number, { line: string; status: "pending" | "ready" }>;
  inningsSummaries: Record<string, InningsSummaryResponse>;
  errorMessage: string | null;
  setFeedStatus: (status: LiveFeedStatus) => void;
  setError: (message: string) => void;
  setScorecard: (scorecard: ScorecardResponse) => void;
  bumpLeaderboardRevision: (revision: number) => void;
  bumpPredictionVersion: () => void;
  setChatMessages: (messages: ChatMessage[]) => void;
  applyChatEvent: (message: ChatMessage) => void;
  removeChatMessage: (messageId: string) => void;
  applyCommentaryEvent: (payload: {
    ballSeq: number;
    line: string;
    status: "pending" | "ready";
  }) => void;
  applyInningsSummaryEvent: (summary: InningsSummaryResponse) => void;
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
  leaderboardRevision: 0,
  predictionVersion: 0,
  chatMessages: [],
  chatMatchId: null,
  chatNextCursor: null,
  chatHasMore: false,
  commentaryOverrides: {},
  inningsSummaries: {},
  errorMessage: null,

  setFeedStatus: (feedStatus) => set({ feedStatus }),
  bumpLeaderboardRevision: (revision) =>
    set((state) => ({
      leaderboardRevision: Math.max(state.leaderboardRevision, revision),
    })),
  bumpPredictionVersion: () => set((state) => ({ predictionVersion: state.predictionVersion + 1 })),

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
        resultBanner:
          state.match && state.match.cycleId !== snapshot.cycleId ? null : state.resultBanner,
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
        resultBanner:
          state.match && state.match.cycleId !== snapshot.cycleId ? null : state.resultBanner,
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
        resultBanner:
          existingMatch && existingMatch.cycleId !== ball.cycleId ? null : state.resultBanner,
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
        resultBanner: state.match.cycleId !== sync.cycleId ? null : state.resultBanner,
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

  setChatMessages: (chatMessages) => set({ chatMessages }),

  setChatPage: (chatMatchId, chatMessages, chatNextCursor) =>
    set({
      chatMatchId,
      chatMessages,
      chatNextCursor,
      chatHasMore: chatNextCursor !== null,
    }),

  prependChatMessages: (older, chatNextCursor) =>
    set((state) => {
      const existingIds = new Set(state.chatMessages.map((m) => m.id));
      const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
      return {
        chatMessages: [...uniqueOlder, ...state.chatMessages].slice(-300),
        chatNextCursor,
        chatHasMore: chatNextCursor !== null,
      };
    }),

  applyChatEvent: (message) =>
    set((state) => {
      if (state.chatMessages.some((m) => m.id === message.id)) {
        return state;
      }
      return {
        chatMessages: [...state.chatMessages, message].slice(-300),
      };
    }),

  removeChatMessage: (messageId) =>
    set((state) => ({
      chatMessages: state.chatMessages.filter((m) => m.id !== messageId),
    })),

  applyCommentaryEvent: ({ ballSeq, line, status }) =>
    set((state) => ({
      commentaryOverrides: {
        ...state.commentaryOverrides,
        [ballSeq]: { line, status },
      },
    })),

  applyInningsSummaryEvent: (summary) =>
    set((state) => ({
      inningsSummaries: {
        ...state.inningsSummaries,
        [`${summary.cycleId}:${summary.innings}`]: summary,
      },
    })),
}));
