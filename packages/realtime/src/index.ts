const VALID_MATCH_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const VALID_ENV_REGEX = /^[a-z0-9_-]{1,32}$/;

export function validateMatchChannelId(matchId: string): string {
  const trimmed = matchId.trim();
  if (!VALID_MATCH_ID_REGEX.test(trimmed)) {
    throw new Error(`Invalid matchId for Redis channel: '${matchId}'`);
  }
  return trimmed;
}

export function getMatchEventsChannel(env: string, matchId: string): string {
  const normalizedEnv = env.trim().toLowerCase() || "development";
  const safeEnv = VALID_ENV_REGEX.test(normalizedEnv) ? normalizedEnv : "development";
  const safeMatchId = validateMatchChannelId(matchId);
  return `krikbuzz:${safeEnv}:match:${safeMatchId}:events`;
}

export function parseMatchIdFromEventsChannel(channel: string): string | null {
  const parts = channel.split(":");
  if (
    parts.length !== 5 ||
    parts[0] !== "krikbuzz" ||
    parts[2] !== "match" ||
    parts[4] !== "events"
  ) {
    return null;
  }
  const matchId = parts[3]!;
  return VALID_MATCH_ID_REGEX.test(matchId) ? matchId : null;
}

export interface DecodedRealtimeEnvelope {
  type: string;
  matchId?: string;
  seq?: number;
  raw: string;
}

export function decodeRealtimeEnvelope(raw: string): DecodedRealtimeEnvelope | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 262_144) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.type !== "string") {
      return null;
    }
    const seq =
      typeof parsed.seq === "number" && Number.isSafeInteger(parsed.seq) && parsed.seq >= 0
        ? parsed.seq
        : undefined;
    const matchId = typeof parsed.matchId === "string" ? parsed.matchId : undefined;
    return {
      type: parsed.type,
      matchId,
      seq,
      raw,
    };
  } catch {
    return null;
  }
}
