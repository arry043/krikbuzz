import { AskQuestionResponseSchema, type AskQuestionRequest } from "@krikbuzz/contracts";
import { performSingleFlightRefresh } from "@/features/auth/api/auth.api";
import { ApiClientError } from "@/services/api/errors";

export interface AskAnswerWithMeta {
  answer: string;
  intent: string | null;
  status: string | null;
  sourceSeq: number | null;
  cycleId: number | null;
  asOf: string | null;
  fn: string | null;
}

export async function askMatchApi(
  matchId: string,
  body: AskQuestionRequest,
  token?: string | null,
  signal?: AbortSignal,
): Promise<AskAnswerWithMeta> {
  const doFetch = (authToken: string | null | undefined) =>
    fetch(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify(body),
      signal,
      credentials: "include",
    });
  let res = await doFetch(token);
  if (res.status === 401 && token) {
    const fresh = await performSingleFlightRefresh();
    if (fresh && fresh !== token) res = await doFetch(fresh);
  }

  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const code = typeof json?.code === "string" ? json.code : "INTERNAL_ERROR";
    const msg =
      typeof json?.message === "string" ? json.message : `Request failed with HTTP ${res.status}`;
    throw new ApiClientError({
      kind: "http",
      statusCode: res.status,
      code,
      message: msg,
      details: json?.details as Record<string, unknown> | undefined,
    });
  }

  const parsed = AskQuestionResponseSchema.parse(json);
  const seqHeader = res.headers.get("x-ask-source-seq");
  const cycleHeader = res.headers.get("x-ask-cycle-id");

  return {
    answer: parsed.answer,
    intent: res.headers.get("x-ask-intent"),
    status: res.headers.get("x-ask-status"),
    sourceSeq: seqHeader && /^\d+$/.test(seqHeader) ? Number(seqHeader) : null,
    cycleId: cycleHeader && /^\d+$/.test(cycleHeader) ? Number(cycleHeader) : null,
    asOf: res.headers.get("x-ask-as-of"),
    fn: res.headers.get("x-ask-function"),
  };
}
