import {
  MatchBallsResponseSchema,
  MatchesListResponseSchema,
  MatchSummarySchema,
  ScorecardResponseSchema,
  type MatchBallsResponse,
  type MatchesListResponse,
  type MatchSummary,
  type ScorecardResponse,
} from "@krikbuzz/contracts";
import { createApiClient } from "@/services/api/client";

const matchApiClient = createApiClient({
  timeoutMs: 8000,
});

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
