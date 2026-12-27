import {
  LeaderboardResponseSchema,
  MyPredictionsResponseSchema,
  PredictionDistributionResponseSchema,
  PredictionSchema,
  type LeaderboardResponse,
  type LeaderboardScope,
  type MyPredictionsResponse,
  type Prediction,
  type PredictionBucket,
  type PredictionDistributionResponse,
  type SubmitPredictionRequest,
} from "@krikbuzz/contracts";
import { performSingleFlightRefresh } from "@/features/auth/api/auth.api";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { createApiClient } from "@/services/api/client";

// includeAuth enables one refresh-and-retry on 401 (rotated session), instead
// of failing with a stale access token. See chat.api.ts.
const client = createApiClient({
  timeoutMs: 8000,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onUnauthorizedRefresh: performSingleFlightRefresh,
});

export interface AchievementDto {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
}

export interface PersonalPredictionStatsDto {
  matchId: string;
  totalSubmitted: number;
  totalPending: number;
  totalSettled: number;
  totalExact: number;
  totalClose: number;
  totalMisses: number;
  totalVoid: number;
  totalPoints: number;
  currentStreak: number;
  longestStreak: number;
  accuracyPercent: number | null;
  accuracyByBucket: Record<
    PredictionBucket,
    { settled: number; exact: number; accuracyPercent: number | null }
  >;
  currentCycleRank: number | null;
  allTimeRank: number | null;
  achievements: AchievementDto[];
}

export async function submitPredictionApi(
  matchId: string,
  body: SubmitPredictionRequest,
  _token: string,
): Promise<Prediction> {
  return client.request<Prediction>({
    method: "POST",
    path: `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    body,
    includeAuth: true,
    responseSchema: PredictionSchema,
  });
}

export async function fetchMyPredictionsApi(
  matchId: string,
  _token: string,
  params: {
    cycleId?: number;
    innings?: 1 | 2;
    status?: "pending" | "settled" | "void";
    limit?: number;
  } = {},
  signal?: AbortSignal,
): Promise<MyPredictionsResponse> {
  const query: Record<string, string | number> = {};
  if (params.cycleId !== undefined) query.cycleId = params.cycleId;
  if (params.innings !== undefined) query.innings = params.innings;
  if (params.status !== undefined) query.status = params.status;
  if (params.limit !== undefined) query.limit = params.limit;
  return client.request<MyPredictionsResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/predictions/me`,
    includeAuth: true,
    query: Object.keys(query).length > 0 ? query : undefined,
    signal,
    responseSchema: MyPredictionsResponseSchema,
  });
}

export async function fetchMyPredictionStatsApi(
  matchId: string,
  _token: string,
  signal?: AbortSignal,
): Promise<PersonalPredictionStatsDto> {
  return client.request<PersonalPredictionStatsDto>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/predictions/me/stats`,
    includeAuth: true,
    signal,
  });
}

export async function fetchPredictionDistributionApi(
  matchId: string,
  params: { cycleId?: number; innings?: 1 | 2; over?: number } = {},
  token?: string | null,
  signal?: AbortSignal,
): Promise<PredictionDistributionResponse> {
  const query: Record<string, string | number> = {};
  if (params.cycleId !== undefined) query.cycleId = params.cycleId;
  if (params.innings !== undefined) query.innings = params.innings;
  if (params.over !== undefined) query.over = params.over;
  return client.request<PredictionDistributionResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/predictions/distribution`,
    query: Object.keys(query).length > 0 ? query : undefined,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    signal,
    responseSchema: PredictionDistributionResponseSchema,
  });
}

export async function fetchMatchLeaderboardApi(
  matchId: string,
  params: { scope?: LeaderboardScope; cycleId?: number } = {},
  signal?: AbortSignal,
): Promise<LeaderboardResponse> {
  const query: Record<string, string | number> = {};
  if (params.scope !== undefined) query.scope = params.scope;
  if (params.cycleId !== undefined) query.cycleId = params.cycleId;
  return client.request<LeaderboardResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
    query: Object.keys(query).length > 0 ? query : undefined,
    signal,
    responseSchema: LeaderboardResponseSchema,
  });
}
