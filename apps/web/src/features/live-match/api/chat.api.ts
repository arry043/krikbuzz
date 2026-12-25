import {
  ChatHistoryResponseSchema,
  ChatMessageSchema,
  ReportChatMessageResponseSchema,
  type ChatHistoryResponse,
  type ChatMessage,
  type ReportChatMessageResponse,
} from "@krikbuzz/contracts";
import { createApiClient } from "@/services/api/client";

const client = createApiClient({ timeoutMs: 10000 });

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
  token: string,
): Promise<ChatMessage> {
  return client.request<ChatMessage>({
    method: "POST",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat`,
    body: { text },
    headers: { Authorization: `Bearer ${token}` },
    responseSchema: ChatMessageSchema,
  });
}

export async function reportChatMessageApi(
  matchId: string,
  messageId: string,
  reason: string,
  token: string,
): Promise<ReportChatMessageResponse> {
  return client.request<ReportChatMessageResponse>({
    method: "POST",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}/report`,
    body: { reason },
    headers: { Authorization: `Bearer ${token}` },
    responseSchema: ReportChatMessageResponseSchema,
  });
}

export async function removeChatMessageAdminApi(
  matchId: string,
  messageId: string,
  token: string,
): Promise<{ removed: boolean; messageId: string }> {
  return client.request<{ removed: boolean; messageId: string }>({
    method: "DELETE",
    path: `/api/matches/${encodeURIComponent(matchId)}/chat/${encodeURIComponent(messageId)}`,
    headers: { Authorization: `Bearer ${token}` },
  });
}
