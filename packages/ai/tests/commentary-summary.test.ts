import { describe, expect, it } from "vitest";
import {
  AiBudgetService,
  AiProviderError,
  CommentaryGeneratorService,
  InningsSummaryGeneratorService,
  buildDeterministicBallLine,
  validateCommentaryOutput,
  validateInningsSummaryOutput,
  type AiStructuredProvider,
  type BudgetRedisClient,
  type CommentaryFactPacket,
  type InningsEvidencePacket,
} from "../src/index";

const SAMPLE_FACTS: CommentaryFactPacket = {
  matchId: "demo",
  cycleId: "cycle-1",
  cycleNo: 1,
  innings: 1,
  ballSeq: 126,
  ballId: "ball-126",
  over: 15,
  ball: 4,
  battingTeamName: "India",
  bowlingTeamName: "Australia",
  strikerName: "Virat Kohli",
  nonStrikerName: "Suryakumar Yadav",
  bowlerName: "Mitchell Starc",
  batRuns: 0,
  extras: 0,
  totalRuns: 0,
  extraType: null,
  isLegal: true,
  isWicket: false,
  dismissalKind: null,
  dismissedBatterName: null,
  scoreBefore: { runs: 142, wickets: 3, overs: "14.3" },
  scoreAfter: { runs: 142, wickets: 3, overs: "14.4" },
  target: null,
};

const SAMPLE_EVIDENCE: InningsEvidencePacket = {
  matchId: "demo",
  cycleId: "cycle-1",
  cycleNo: 1,
  innings: 1,
  battingTeamName: "India",
  bowlingTeamName: "Australia",
  totalRuns: 184,
  totalWickets: 5,
  oversDisplay: "20.0",
  legalBalls: 120,
  target: null,
  chaseOutcome: "not_applicable",
  extrasTotal: 8,
  fours: 16,
  sixes: 7,
  topBatter: { name: "Virat Kohli", runs: 72, balls: 46 },
  bestBowler: { name: "Mitchell Starc", wickets: 3, runsConceded: 31, overs: "4.0" },
  highestPartnership: { batters: "Virat Kohli & Suryakumar Yadav", runs: 68, balls: 41 },
  candidates: [
    {
      candidateId: "top-batter",
      category: "TOP_BATTER",
      factText: "Virat Kohli top-scored with 72 runs off 46 balls.",
      ballSeqs: [42, 88, 104],
    },
    {
      candidateId: "best-bowler",
      category: "BEST_BOWLER",
      factText: "Mitchell Starc took 3/31 in 4.0 overs.",
      ballSeqs: [18, 72, 119],
    },
    {
      candidateId: "highest-partnership",
      category: "HIGHEST_PARTNERSHIP",
      factText: "Virat Kohli and Suryakumar Yadav added 68 runs in 41 balls.",
      ballSeqs: [95],
    },
  ],
};

function makeInMemoryBudgetRedis(): BudgetRedisClient {
  const store = new Map<string, number>();
  return {
    async incrby(key: string, value: number) {
      const next = (store.get(key) ?? 0) + value;
      store.set(key, next);
      return next;
    },
    async decrby(key: string, value: number) {
      const next = (store.get(key) ?? 0) - value;
      store.set(key, next);
      return next;
    },
    async expire() {
      return 1;
    },
    async mget(...keys: string[]) {
      return keys.map((k) => (store.has(k) ? String(store.get(k)) : null));
    },
  };
}

describe("PHASE-10 AI Commentary & Innings Summary Validation", () => {
  it("rejects fabricated sixes, wickets, score mismatches, and unknown players (Tests C, D, E)", () => {
    expect(
      validateCommentaryOutput(
        { schemaVersion: 1, text: "Virat Kohli smashes a towering six off Starc!" },
        SAMPLE_FACTS,
      ).valid,
    ).toBe(false);

    expect(
      validateCommentaryOutput(
        { schemaVersion: 1, text: "WICKET! Starc bowls Virat Kohli cleanly!" },
        SAMPLE_FACTS,
      ).valid,
    ).toBe(false);

    expect(
      validateCommentaryOutput(
        { schemaVersion: 1, text: "Starc bowls a dot ball to Virat Kohli, India move to 145/2." },
        SAMPLE_FACTS,
      ).valid,
    ).toBe(false);

    expect(
      validateCommentaryOutput(
        { schemaVersion: 1, text: "Jasprit Bumrah bowls a tight dot ball to Steve Smith." },
        SAMPLE_FACTS,
      ).valid,
    ).toBe(false);

    expect(
      validateCommentaryOutput(
        {
          schemaVersion: 1,
          text: "Mitchell Starc bowls a tight dot ball to Virat Kohli, keeping India at 142/3.",
        },
        SAMPLE_FACTS,
      ).valid,
    ).toBe(true);
  });

  it("handles provider timeout -> fallback, validation retry, and budget exhaustion (Tests F, G, O)", async () => {
    const timedOutPrimary: AiStructuredProvider = {
      name: "gemini",
      isConfigured: () => true,
      generateJson: async () => {
        throw new AiProviderError("gemini", "TIMEOUT", "Timed out", true);
      },
    };
    let groqCalls = 0;
    const retryingGroq: AiStructuredProvider = {
      name: "groq",
      isConfigured: () => true,
      generateJson: async () => {
        groqCalls += 1;
        // First call hallucinates a six on a dot ball; second call corrects it
        const text =
          groqCalls === 1
            ? "Virat Kohli launches Mitchell Starc for a huge six!"
            : "Mitchell Starc keeps it tight with a dot ball to Virat Kohli at 142/3.";
        return {
          provider: "groq",
          model: "llama-3.1-8b-instant",
          rawText: JSON.stringify({ schemaVersion: 1, text }),
          parsedJson: { schemaVersion: 1, text },
          latencyMs: 15,
        };
      },
    };

    const budget = new AiBudgetService(makeInMemoryBudgetRedis(), {
      dailyRequestLimit: 3,
    });
    const svc = new CommentaryGeneratorService(budget, {
      providers: [timedOutPrimary, retryingGroq],
    });

    const result = await svc.generate(SAMPLE_FACTS);
    expect(result.status).toBe("ready");
    expect(result.provider).toBe("groq");
    expect(result.validationFailures).toContain("false_six");

    expect((await budget.getSnapshot()).requests).toBe(3);
    await svc.generate(SAMPLE_FACTS);
    const exhaustedRes = await svc.generate(SAMPLE_FACTS);
    expect(exhaustedRes.status).toBe("fallback");
    expect(exhaustedRes.line).toBe(buildDeterministicBallLine(SAMPLE_FACTS));
  });

  it("enforces exactly 3 distinct evidence-linked highlights on innings summaries (Tests M, N)", async () => {
    expect(
      validateInningsSummaryOutput(
        {
          schemaVersion: 1,
          paragraph: "India posted 184/5 in 20 overs with strong batting from Kohli.",
          highlights: [
            { candidateId: "top-batter", text: "Virat Kohli scored 72 off 46 balls." },
            { candidateId: "best-bowler", text: "Mitchell Starc claimed 3/31 in 4 overs." },
          ],
        },
        SAMPLE_EVIDENCE,
      ).valid,
    ).toBe(false);

    expect(
      validateInningsSummaryOutput(
        {
          schemaVersion: 1,
          paragraph: "India posted 184/5 in 20 overs with strong batting from Kohli.",
          highlights: [
            { candidateId: "top-batter", text: "Virat Kohli scored 72 off 46 balls." },
            { candidateId: "top-batter", text: "Kohli top scored with 72 runs." },
            { candidateId: "best-bowler", text: "Mitchell Starc claimed 3/31 in 4 overs." },
          ],
        },
        SAMPLE_EVIDENCE,
      ).valid,
    ).toBe(false);

    const summarySvc = new InningsSummaryGeneratorService(undefined, { providers: [] });
    const fallbackSummary = await summarySvc.generate(SAMPLE_EVIDENCE);
    expect(fallbackSummary.status).toBe("fallback");
    expect(fallbackSummary.highlights).toHaveLength(3);
    expect(fallbackSummary.highlights[0]?.ballSeqs).toEqual([42, 88, 104]);
  });
});

it("AI-023 retries a two-highlight response and resolves three original evidence links", async () => {
  let attempts = 0;
  const provider: AiStructuredProvider = {
    name: "gemini",
    isConfigured: () => true,
    generateJson: async () => {
      attempts++;
      const parsedJson = {
        schemaVersion: 1,
        paragraph: "India posted 184/5 in 20 overs.",
        highlights: SAMPLE_EVIDENCE.candidates
          .slice(0, attempts === 1 ? 2 : 3)
          .map((c) => ({ candidateId: c.candidateId, text: c.factText })),
      };
      return {
        provider: "gemini",
        model: "fixture",
        latencyMs: 1,
        parsedJson,
        rawText: JSON.stringify(parsedJson),
      };
    },
  };
  const result = await new InningsSummaryGeneratorService(undefined, {
    providers: [provider],
  }).generate(SAMPLE_EVIDENCE);
  expect(attempts).toBe(2);
  expect(result.status).toBe("ready");
  expect(result.highlights.map((h) => h.ballSeqs)).toEqual(
    SAMPLE_EVIDENCE.candidates.map((c) => c.ballSeqs),
  );
});
