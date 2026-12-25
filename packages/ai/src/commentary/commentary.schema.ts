export interface CommentaryFactPacket {
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  ballSeq: number;
  over: number;
  ball: number;
  battingTeamName: string;
  bowlingTeamName: string;
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
  batRuns: number;
  extras: number;
  totalRuns: number;
  extraType: "wide" | "no_ball" | "bye" | "leg_bye" | null;
  isLegal: boolean;
  isWicket: boolean;
  dismissalKind: string | null;
  dismissedBatterName: string | null;
  scoreBefore: { runs: number; wickets: number; overs: string };
  scoreAfter: { runs: number; wickets: number; overs: string };
  target: number | null;
}

export interface CommentaryModelOutput {
  schemaVersion: 1;
  text: string;
  claims?: Array<{ factKey: string; value: string | number | boolean }>;
}

export interface CommentaryValidationResult {
  valid: boolean;
  reason?: string;
  category?: string;
}

const HTML_OR_MARKDOWN_RE = /<[^>]+>|```/;
const SCORE_PAIR_RE = /\b(\d{1,3})\/(\d{1,2})\b/g;

export function parseCommentaryModelOutput(raw: unknown): CommentaryModelOutput | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.text !== "string") return null;
  const text = obj.text.trim();
  if (!text) return null;
  return {
    schemaVersion: 1,
    text,
    claims: Array.isArray(obj.claims)
      ? (obj.claims as Array<{ factKey: string; value: string | number | boolean }>)
      : undefined,
  };
}

export function validateCommentaryOutput(
  output: CommentaryModelOutput,
  facts: CommentaryFactPacket,
): CommentaryValidationResult {
  const text = output.text.trim();
  if (text.length < 12 || text.length > 320) {
    return { valid: false, category: "length", reason: "Commentary length out of bounds." };
  }
  if (HTML_OR_MARKDOWN_RE.test(text)) {
    return {
      valid: false,
      category: "unsafe_markup",
      reason: "HTML or markdown fences disallowed.",
    };
  }

  const lower = text.toLowerCase();

  // 1. Outcome consistency checks
  if (!facts.isWicket && /\b(wicket|dismissed|bowled|caught|lbw|stumped|out!)\b/i.test(lower)) {
    return {
      valid: false,
      category: "false_wicket",
      reason: "Mentions wicket on non-wicket ball.",
    };
  }
  if (
    facts.isWicket &&
    !/\b(wicket|dismissed|bowled|caught|lbw|stumped|run out|out)\b/i.test(lower)
  ) {
    return { valid: false, category: "missed_wicket", reason: "Omits wicket on wicket delivery." };
  }

  if (facts.batRuns !== 6 && /\b(six|sixer|maximum)\b/i.test(lower)) {
    return { valid: false, category: "false_six", reason: "Mentions six when batRuns != 6." };
  }
  if (facts.batRuns !== 4 && /\b(four|boundary)\b/i.test(lower)) {
    return {
      valid: false,
      category: "false_four",
      reason: "Mentions four/boundary when batRuns != 4.",
    };
  }
  if (facts.totalRuns > 0 && /\b(dot ball|no run)\b/i.test(lower)) {
    return {
      valid: false,
      category: "false_dot",
      reason: "Mentions dot ball when runs were scored.",
    };
  }
  if (facts.extraType !== "wide" && /\bwide\b/i.test(lower)) {
    return { valid: false, category: "false_wide", reason: "Mentions wide on non-wide delivery." };
  }
  if (facts.extraType !== "no_ball" && /\bno[- ]ball\b/i.test(lower)) {
    return {
      valid: false,
      category: "false_noball",
      reason: "Mentions no-ball on non-no-ball delivery.",
    };
  }

  // 2. Score pair consistency (if text prints X/Y, it must match scoreBefore or scoreAfter)
  let match: RegExpExecArray | null;
  SCORE_PAIR_RE.lastIndex = 0;
  while ((match = SCORE_PAIR_RE.exec(text)) !== null) {
    const r = Number(match[1]);
    const w = Number(match[2]);
    const matchesAfter = r === facts.scoreAfter.runs && w === facts.scoreAfter.wickets;
    const matchesBefore = r === facts.scoreBefore.runs && w === facts.scoreBefore.wickets;
    if (!matchesAfter && !matchesBefore) {
      return {
        valid: false,
        category: "score_mismatch",
        reason: `Score ${r}/${w} contradicts ${facts.scoreAfter.runs}/${facts.scoreAfter.wickets}.`,
      };
    }
  }

  // 3. Reject hallucinated participant names (if a capitalized two-word name appears that isn't in facts)
  const allowedTokens = new Set(
    [
      facts.strikerName,
      facts.nonStrikerName,
      facts.bowlerName,
      facts.dismissedBatterName ?? "",
      facts.battingTeamName,
      facts.bowlingTeamName,
    ]
      .join(" ")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean),
  );
  const twoWordNames = text.match(/\b[A-Z][a-z]{2,}\s+[A-Z][a-z]{2,}\b/g) ?? [];
  for (const candidate of twoWordNames) {
    const parts = candidate.toLowerCase().split(/\s+/);
    const anyAllowed = parts.some((p) => allowedTokens.has(p));
    if (!anyAllowed) {
      return {
        valid: false,
        category: "unknown_entity",
        reason: `Unverified player/entity name '${candidate}'.`,
      };
    }
  }

  return { valid: true };
}
