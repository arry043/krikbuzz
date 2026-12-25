export type HighlightCategory =
  | "TOP_BATTER"
  | "BEST_BOWLER"
  | "HIGHEST_PARTNERSHIP"
  | "HIGHEST_SCORING_OVER"
  | "BOUNDARY_TOTAL"
  | "EXTRAS"
  | "CHASE_COMPLETION"
  | "INNINGS_TOTAL";

export interface HighlightCandidate {
  candidateId: string;
  category: HighlightCategory;
  factText: string;
  ballSeqs: number[];
}

export interface InningsEvidencePacket {
  matchId: string;
  cycleId: string;
  cycleNo: number;
  innings: 1 | 2;
  battingTeamName: string;
  bowlingTeamName: string;
  totalRuns: number;
  totalWickets: number;
  oversDisplay: string;
  legalBalls: number;
  target: number | null;
  chaseOutcome: "won" | "lost" | "tied" | "not_applicable";
  extrasTotal: number;
  fours: number;
  sixes: number;
  topBatter: { name: string; runs: number; balls: number } | null;
  bestBowler: { name: string; wickets: number; runsConceded: number; overs: string } | null;
  highestPartnership: { batters: string; runs: number; balls: number } | null;
  candidates: HighlightCandidate[];
}

export interface SummaryModelOutput {
  schemaVersion: 1;
  paragraph: string;
  highlights: Array<{ candidateId: string; text: string }>;
}

export interface ValidatedSummaryHighlight {
  candidateId: string;
  category: HighlightCategory;
  text: string;
  ballSeqs: number[];
}

export interface SummaryValidationResult {
  valid: boolean;
  reason?: string;
  category?: string;
  resolvedHighlights?: ValidatedSummaryHighlight[];
}

const HTML_OR_MARKDOWN_RE = /<[^>]+>|```/;

export function parseSummaryModelOutput(raw: unknown): SummaryModelOutput | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.paragraph !== "string" || !Array.isArray(obj.highlights)) return null;

  const highlights: Array<{ candidateId: string; text: string }> = [];
  for (const h of obj.highlights) {
    if (!h || typeof h !== "object") return null;
    const item = h as Record<string, unknown>;
    if (typeof item.candidateId !== "string" || typeof item.text !== "string") return null;
    highlights.push({
      candidateId: item.candidateId.trim(),
      text: item.text.trim(),
    });
  }

  return {
    schemaVersion: 1,
    paragraph: obj.paragraph.trim(),
    highlights,
  };
}

export function validateInningsSummaryOutput(
  output: SummaryModelOutput,
  evidence: InningsEvidencePacket,
): SummaryValidationResult {
  const paragraph = output.paragraph.trim();
  if (paragraph.length < 20 || paragraph.length > 1200) {
    return {
      valid: false,
      category: "paragraph_length",
      reason: "Summary paragraph length out of bounds.",
    };
  }
  if (HTML_OR_MARKDOWN_RE.test(paragraph)) {
    return {
      valid: false,
      category: "unsafe_markup",
      reason: "HTML or markdown disallowed in paragraph.",
    };
  }

  if (output.highlights.length !== 3) {
    return {
      valid: false,
      category: "highlight_count",
      reason: `Expected exactly 3 highlights, got ${output.highlights.length}.`,
    };
  }

  // Chase outcome contradiction check
  if (
    evidence.chaseOutcome === "lost" &&
    /\b(chased down|completed the chase|sealed victory|won the match)\b/i.test(paragraph)
  ) {
    return {
      valid: false,
      category: "chase_contradiction",
      reason: "Paragraph claims successful chase when chasing team fell short.",
    };
  }

  const candidateMap = new Map(evidence.candidates.map((c) => [c.candidateId, c]));
  const seenIds = new Set<string>();
  const seenCategories = new Set<HighlightCategory>();
  const normalizedTexts = new Set<string>();
  const resolved: ValidatedSummaryHighlight[] = [];

  for (const h of output.highlights) {
    if (h.text.length < 10 || h.text.length > 300 || HTML_OR_MARKDOWN_RE.test(h.text)) {
      return { valid: false, category: "highlight_text", reason: "Invalid highlight text." };
    }

    const candidate = candidateMap.get(h.candidateId);
    if (!candidate) {
      return {
        valid: false,
        category: "unknown_candidate",
        reason: `Candidate '${h.candidateId}' does not exist in evidence.`,
      };
    }

    if (seenIds.has(h.candidateId) || seenCategories.has(candidate.category)) {
      return {
        valid: false,
        category: "duplicate_highlight",
        reason: `Duplicate highlight candidate or category '${candidate.category}'.`,
      };
    }

    const norm = h.text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    if (normalizedTexts.has(norm)) {
      return {
        valid: false,
        category: "duplicate_highlight_text",
        reason: "Highlights must be meaningfully distinct.",
      };
    }

    seenIds.add(h.candidateId);
    seenCategories.add(candidate.category);
    normalizedTexts.add(norm);
    resolved.push({
      candidateId: candidate.candidateId,
      category: candidate.category,
      text: h.text,
      ballSeqs: candidate.ballSeqs,
    });
  }

  return { valid: true, resolvedHighlights: resolved };
}
