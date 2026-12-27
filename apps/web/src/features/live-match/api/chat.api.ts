import {
  ChatHistoryResponseSchema,
  ChatMessageSchema,
  ReportChatMessageResponseSchema,
  type ChatHistoryResponse,
  type ChatMessage,
  type ReportChatMessageResponse,
} from "@krikbuzz/contracts";
import { performSingleFlightRefresh } from "@/features/auth/api/auth.api";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { createApiClient } from "@/services/api/client";

// Authenticated calls must go through includeAuth so a 401 (e.g. the access
// token's session was rotated by a refresh in another tab) triggers one
// refresh-and-retry instead of surfacing "Session has been revoked".
const client = createApiClient({
  timeoutMs: 10000,
  getAccessToken: () => useAuthStore.getState().accessToken,
  onUnauthorizedRefresh: performSingleFlightRefresh,
});

export async function fetchChatHistoryApi(
  matchId: string,
  params: { before?: string; limit?: number } = {},
  signal?: AbortSignal,
): Promise<ChatHistoryResponse> {
  const query: Record<string, string | number> = {};
  if (params.before) query.before = params.before;
  if (params.limit !== undefined) query.limit = params.limit;
  return client.request<ChatHistoryResponse>({
    method: "GET",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat`,
    query: Object.keys(query).length > 0 ? query : undefined,
    signal,
    responseSchema: ChatHistoryResponseSchema,
  });
}

export async function postChatMessageApi(
  matchId: string,
  text: string,
  _token: string,
): Promise<ChatMessage> {
  return client.request<ChatMessage>({
    method: "POST",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat`,
    body: { text },
    includeAuth: true,
    responseSchema: ChatMessageSchema,
  });
}

export async function reportChatMessageApi(
  matchId: string,
  messageId: string,
  reason: string,
  _token: string,
): Promise<ReportChatMessageResponse> {
  return client.request<ReportChatMessageResponse>({
    method: "POST",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}/report`,
    body: { reason },
    includeAuth: true,
    responseSchema: ReportChatMessageResponseSchema,
  });
}

export async function removeChatMessageAdminApi(
  matchId: string,
  messageId: string,
  _token: string,
): Promise<{ removed: boolean; messageId: string }> {
  return client.request<{ removed: boolean; messageId: string }>({
    method: "DELETE",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}`,
    includeAuth: true,
  });
}
