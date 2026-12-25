import {
  InningsSummaryResponseSchema,
  MatchBallsResponseSchema,
  MatchesListResponseSchema,
  MatchSummarySchema,
  PartnershipsResponseSchema,
  ScorecardResponseSchema,
  type InningsSummaryResponse,
  type MatchBallsResponse,
  type MatchesListResponse,
  type MatchSummary,
  type PartnershipsResponse,
  type ScorecardResponse,
} from "@krikbuzz/contracts";
import { createApiClient } from "@/services/api/client";

const matchApiClient = createApiClient({
  timeoutMs: 8000,
});

export interface MatchCycleSummaryItem {
  cycleId: number;
  status: string;
  resultText: string | null;
  startedAt: string;
  completedAt: string | null;
  innings: Array<{
    innings: 1 | 2;
    battingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    status: string;
  }>;
}

export interface MatchCyclesResponse {
  matchId: string;
  cycles: MatchCycleSummaryItem[];
}

export type CommentaryFilterOption =
  "all" | "wickets" | "boundaries" | "sixes" | "fours" | "extras";

export interface CommentaryItem {
  matchId: string;
  cycleId: number;
  innings: 1 | 2;
  seq: number;
  over: number;
  ball: number;
  deliveryInOver: number;
  oversDisplay: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  batRuns: number;
  extras: number;
  extraType: "wide" | "no_ball" | "bye" | "leg_bye" | null;
  isLegal: boolean;
  isWicket: boolean;
  dismissalText: string | null;
  factualLine: string;
  aiLine: string | null;
  aiStatus: "pending" | "ready" | "failed" | null;
  score: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
  };
  timestamp: string;
}

export interface MatchCommentaryResponse {
  matchId: string;
  cycleId: number;
  items: CommentaryItem[];
  nextCursor: number | null;
  hasMore: boolean;
}

export async function fetchMatchesApi(signal?: AbortSignal): Promise<MatchesListResponse> {
  return matchApiClient.request<MatchesListResponse>({
    method: "GET",
    path: "/api/matches",
    signal,
    responseSchema: MatchesListResponseSchema,
  });
}

export async function fetchMatchApi(matchId: string, signal?: AbortSignal): Promise<MatchSummary> {
  return matchApiClient.request<MatchSummary>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}`,
    signal,
    responseSchema: MatchSummarySchema,
  });
}

export async function fetchMatchBallsApi(
  matchId: string,
  since: number,
  signal?: AbortSignal,
): Promise<MatchBallsResponse> {
  return matchApiClient.request<MatchBallsResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/balls`,
    query: { since },
    signal,
    responseSchema: MatchBallsResponseSchema,
  });
}

export async function fetchMatchScorecardApi(
  matchId: string,
  cycleId?: number,
  signal?: AbortSignal,
): Promise<ScorecardResponse> {
  return matchApiClient.request<ScorecardResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/scorecard`,
    query: cycleId !== undefined ? { cycleId } : undefined,
    signal,
    responseSchema: ScorecardResponseSchema,
  });
}

export async function fetchMatchPartnershipsApi(
  matchId: string,
  cycleId?: number,
  innings?: 1 | 2,
  signal?: AbortSignal,
): Promise<PartnershipsResponse> {
  const query: Record<string, string | number> = {};
  if (cycleId !== undefined) query.cycleId = cycleId;
  if (innings !== undefined) query.innings = innings;
  return matchApiClient.request<PartnershipsResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/partnerships`,
    query: Object.keys(query).length > 0 ? query : undefined,
    signal,
    responseSchema: PartnershipsResponseSchema,
  });
}

export async function fetchMatchCyclesApi(
  matchId: string,
  limit = 20,
  signal?: AbortSignal,
): Promise<MatchCyclesResponse> {
  return matchApiClient.request<MatchCyclesResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/cycles`,
    query: { limit },
    signal,
  });
}

export async function fetchInningsSummaryApi(
  matchId: string,
  innings: 1 | 2,
  cycleId?: number,
  signal?: AbortSignal,
): Promise<InningsSummaryResponse> {
  return matchApiClient.request<InningsSummaryResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/innings/${innings}/summary`,
    query: cycleId !== undefined ? { cycleId } : undefined,
    signal,
    responseSchema: InningsSummaryResponseSchema,
  });
}

export async function fetchMatchCommentaryApi(
  matchId: string,
  params: {
    cycleId?: number;
    innings?: 1 | 2;
    filter?: CommentaryFilterOption;
    cursor?: number;
    limit?: number;
  } = {},
  signal?: AbortSignal,
): Promise<MatchCommentaryResponse> {
  const query: Record<string, string | number> = {};
  if (params.cycleId !== undefined) query.cycleId = params.cycleId;
  if (params.innings !== undefined) query.innings = params.innings;
  if (params.filter !== undefined) query.filter = params.filter;
  if (params.cursor !== undefined) query.cursor = params.cursor;
  if (params.limit !== undefined) query.limit = params.limit;
  return matchApiClient.request<MatchCommentaryResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/commentary`,
    query: Object.keys(query).length > 0 ? query : undefined,
    signal,
  });
}
