import { describe, expect, it } from "vitest";

import {
  ApiErrorResponseSchema,
  AskQuestionRequestSchema,
  AskQuestionResponseSchema,
  AuthSessionResponseSchema,
  BallSchema,
  CursorSeqSchema,
  HealthResponseSchema,
  InningsSummaryResponseSchema,
  KNOWN_WS_EVENT_TYPES,
  LeaderboardResponseSchema,
  LoginRequestSchema,
  MatchBallsResponseSchema,
  MatchesListResponseSchema,
  OversStringSchema,
  PostChatRequestSchema,
  PredictionBucketSchema,
  PredictionSchema,
  SignupRequestSchema,
  SimulateRequestSchema,
  SubmitPredictionRequestSchema,
  UpdateProfileRequestSchema,
  WsServerEventSchema,
  parseCursorQueryParam,
  parseWsFrame,
} from "../src/index";

const SAMPLE_BALL = {
  type: "ball" as const,
  matchId: "demo",
  cycleId: 12,
  seq: 3121,
  innings: 1 as const,
  over: 15,
  ball: 4,
  deliveryInOver: 5,
  striker: "Virat Kohli",
  nonStriker: "Rohit Sharma",
  bowler: "Mitchell Starc",
  runs: 4,
  batRuns: 4,
  extras: 0,
  extraType: null,
  isLegal: true,
  isWicket: false,
  dismissal: null,
  score: {
    runs: 142,
    wickets: 3,
    legalBalls: 88,
    overs: "14.4",
    runRate: 9.68,
  },
  timestamp: "2026-12-23T10:30:00.000Z",
};

const SAMPLE_USER_ID = "00000000-0000-4000-8000-000000000001";
const SAMPLE_PRED_ID = "00000000-0000-4000-8000-000000000002";
const SAMPLE_MSG_ID = "00000000-0000-4000-8000-000000000003";

describe("@krikbuzz/contracts — primitives & cursor invariants", () => {
  it("validates cricket overs strings and rejects decimal ambiguities", () => {
    for (const valid of ["0.0", "0.5", "1.0", "14.4", "19.5", "20.0"]) {
      expect(OversStringSchema.safeParse(valid).success).toBe(true);
    }
    for (const invalid of ["1.6", "2.9", "20.1", "21.0", "-1.2", "01.2", "abc"]) {
      expect(OversStringSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("parses cursor query parameters strictly without coercing invalid values to 0", () => {
    expect(parseCursorQueryParam(undefined)).toEqual({ ok: true, value: 0 });
    expect(parseCursorQueryParam("0")).toEqual({ ok: true, value: 0 });
    expect(parseCursorQueryParam("3120")).toEqual({ ok: true, value: 3120 });

    for (const bad of ["", "-1", "1.5", "01", "abc", ["1", "2"], "9007199254740992"]) {
      expect(parseCursorQueryParam(bad).ok).toBe(false);
    }

    expect(CursorSeqSchema.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(false);
    expect(CursorSeqSchema.safeParse(-1).success).toBe(false);
    expect(CursorSeqSchema.safeParse(1.5).success).toBe(false);
  });

  it("enforces exact ASCII wire prediction buckets", () => {
    expect(PredictionBucketSchema.safeParse("0-5").success).toBe(true);
    expect(PredictionBucketSchema.safeParse("6-10").success).toBe(true);
    expect(PredictionBucketSchema.safeParse("11+").success).toBe(true);

    for (const invalid of ["0–5", "6–10", "11", "11-15"]) {
      expect(PredictionBucketSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe("@krikbuzz/contracts — Auth & User isolation", () => {
  it("normalizes email, preserves password whitespace, rejects role injection & unknown fields", () => {
    const parsed = SignupRequestSchema.parse({
      email: "  Fan@Example.INVALID ",
      password: " example-only-42 ",
      name: "  Arif  ",
    });
    expect(parsed.email).toBe("fan@example.invalid");
    expect(parsed.password).toBe(" example-only-42 ");
    expect(parsed.name).toBe("Arif");

    expect(
      SignupRequestSchema.safeParse({
        email: "fan@example.com",
        password: "example-only-42",
        name: "Arif",
        role: "admin",
      }).success,
    ).toBe(false);

    expect(
      SignupRequestSchema.safeParse({
        email: "fan@example.com",
        password: "example-only-42",
        name: "   ",
      }).success,
    ).toBe(false);

    expect(
      LoginRequestSchema.safeParse({
        email: "FAN@example.com",
        password: "pw ",
        extra: true,
      }).success,
    ).toBe(false);

    expect(
      UpdateProfileRequestSchema.safeParse({
        role: "admin",
      }).success,
    ).toBe(false);

    expect(
      AuthSessionResponseSchema.safeParse({
        token: "jwt-token",
        user: {
          id: SAMPLE_USER_ID,
          email: "fan@example.invalid",
          name: "Arif",
          role: "fan",
          avatar: null,
        },
      }).success,
    ).toBe(true);
  });
});

describe("@krikbuzz/contracts — Canonical Ball & REST endpoints", () => {
  it("validates the API_CONTRACT.md Ball fixture and illegal/wicket invariants", () => {
    expect(BallSchema.safeParse(SAMPLE_BALL).success).toBe(true);
    expect(MatchBallsResponseSchema.safeParse({ balls: [SAMPLE_BALL] }).success).toBe(true);

    // Wide cannot be legal
    expect(
      BallSchema.safeParse({
        ...SAMPLE_BALL,
        runs: 1,
        batRuns: 0,
        extras: 1,
        extraType: "wide",
        isLegal: true,
      }).success,
    ).toBe(false);

    // Wide with isLegal: false is valid
    expect(
      BallSchema.safeParse({
        ...SAMPLE_BALL,
        runs: 1,
        batRuns: 0,
        extras: 1,
        extraType: "wide",
        isLegal: false,
      }).success,
    ).toBe(true);

    // runs != batRuns + extras fails
    expect(BallSchema.safeParse({ ...SAMPLE_BALL, runs: 6 }).success).toBe(false);

    // isWicket without dismissal fails
    expect(BallSchema.safeParse({ ...SAMPLE_BALL, isWicket: true, dismissal: null }).success).toBe(
      false,
    );

    // Overs mismatched with legalBalls fails
    expect(
      BallSchema.safeParse({
        ...SAMPLE_BALL,
        score: { ...SAMPLE_BALL.score, overs: "14.5" },
      }).success,
    ).toBe(false);
  });

  it("validates health, matches, predictions, leaderboard, chat, ask, simulate, summary, and errors", () => {
    expect(HealthResponseSchema.safeParse({ status: "ok" }).success).toBe(true);
    expect(HealthResponseSchema.safeParse({ status: "ok", extra: 1 }).success).toBe(false);

    expect(
      MatchesListResponseSchema.safeParse({
        matches: [
          {
            id: "demo",
            title: "India vs Australia",
            format: "T20",
            simulated: true,
            status: "live",
            cycleId: 12,
            lastSeq: 3121,
            innings: 1,
            over: 15,
            battingTeam: "India",
            bowlingTeam: "Australia",
            striker: "Virat Kohli",
            nonStriker: "Rohit Sharma",
            bowler: "Mitchell Starc",
            target: null,
            requiredRunRate: null,
            score: SAMPLE_BALL.score,
            predictionWindow: { cycleId: 12, innings: 1, over: 16, status: "open" },
            updatedAt: "2026-12-23T10:30:00.000Z",
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      SubmitPredictionRequestSchema.safeParse({ innings: 1, over: 16, bucket: "6-10" }).success,
    ).toBe(true);

    // Pending prediction with points fails consistency
    expect(
      PredictionSchema.safeParse({
        id: SAMPLE_PRED_ID,
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        over: 16,
        bucket: "6-10",
        status: "pending",
        points: 10,
        resolvedSeq: null,
      }).success,
    ).toBe(false);

    // Valid settled prediction
    expect(
      PredictionSchema.safeParse({
        id: SAMPLE_PRED_ID,
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        over: 16,
        bucket: "6-10",
        status: "settled",
        points: 10,
        resolvedSeq: 3130,
      }).success,
    ).toBe(true);

    expect(
      LeaderboardResponseSchema.safeParse({
        matchId: "demo",
        cycleId: 12,
        revision: 3130,
        leaderboard: [
          {
            rank: 1,
            userId: SAMPLE_USER_ID,
            name: "Arif",
            avatar: null,
            points: 10,
            exact: 1,
            close: 0,
            misses: 0,
            streak: 1,
          },
        ],
      }).success,
    ).toBe(true);

    // Unicode / Hindi / emoji chat
    expect(PostChatRequestSchema.parse({ text: "  शानदार चौका! 🏏  " }).text).toBe(
      "शानदार चौका! 🏏",
    );
    expect(PostChatRequestSchema.safeParse({ text: "   " }).success).toBe(false);

    expect(AskQuestionRequestSchema.safeParse({ question: "Who is top scorer?" }).success).toBe(
      true,
    );
    expect(
      AskQuestionResponseSchema.safeParse({
        answer: "I can only verify facts from this simulated match.",
      }).success,
    ).toBe(true);

    expect(SimulateRequestSchema.safeParse(undefined).success).toBe(true);
    expect(SimulateRequestSchema.safeParse({}).success).toBe(true);

    // Ready innings summary must have 3 highlights
    expect(
      InningsSummaryResponseSchema.safeParse({
        cycleId: 12,
        innings: 1,
        status: "ready",
        paragraph: "Summary text.",
        highlights: [
          { text: "H1", ballSeqs: [1] },
          { text: "H2", ballSeqs: [2] },
        ],
      }).success,
    ).toBe(false);

    expect(
      ApiErrorResponseSchema.safeParse({
        statusCode: 422,
        code: "MESSAGE_BLOCKED",
        message: "Please keep the conversation respectful.",
        requestId: "req-demo-01",
      }).success,
    ).toBe(true);
  });
});

describe("@krikbuzz/contracts — Native WebSocket 13-event protocol", () => {
  it("validates all 13 documented WebSocket event types and safe frame decoder", () => {
    const events = [
      SAMPLE_BALL,
      { type: "sync_complete", matchId: "demo", lastSeq: 3121 },
      { type: "heartbeat", matchId: "demo", lastSeq: 3121, timestamp: "2026-12-23T10:30:02.000Z" },
      {
        type: "commentary",
        matchId: "demo",
        cycleId: 12,
        ballSeq: 3121,
        line: "Four runs for Kohli.",
        status: "ready",
      },
      {
        type: "prediction_locked",
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        over: 16,
        firstSeq: 3124,
      },
      {
        type: "over_complete",
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        over: 15,
        runs: 9,
        bucket: "6-10",
        finalSeq: 3123,
      },
      { type: "leaderboard", matchId: "demo", cycleId: 12, revision: 3130 },
      {
        type: "chat",
        matchId: "demo",
        message: {
          id: SAMPLE_MSG_ID,
          matchId: "demo",
          author: { id: SAMPLE_USER_ID, name: "Arif", avatar: null },
          text: "What a finish!",
          createdAt: "2026-12-23T10:30:05.000Z",
        },
      },
      { type: "chat_removed", matchId: "demo", messageId: SAMPLE_MSG_ID },
      {
        type: "innings_complete",
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        finalSeq: 3140,
        score: { runs: 180, wickets: 6, legalBalls: 120, overs: "20.0", runRate: 9 },
      },
      {
        type: "innings_summary",
        matchId: "demo",
        cycleId: 12,
        innings: 1,
        paragraph: "Strong innings total.",
        highlights: [
          { text: "H1", ballSeqs: [3100] },
          { text: "H2", ballSeqs: [3121] },
          { text: "H3", ballSeqs: [3140] },
        ],
      },
      {
        type: "match_complete",
        matchId: "demo",
        cycleId: 12,
        finalSeq: 3260,
        result: { outcome: "win", winner: "India", marginText: "India won by 12 runs" },
      },
      { type: "match_started", matchId: "demo", cycleId: 13, startSeq: 3261 },
    ];

    expect(events).toHaveLength(KNOWN_WS_EVENT_TYPES.length);

    for (const evt of events) {
      expect(WsServerEventSchema.safeParse(evt).success).toBe(true);
      const decoded = parseWsFrame(JSON.stringify(evt));
      expect(decoded.kind).toBe("known");
    }

    // Unknown future event types must be safely ignored
    expect(parseWsFrame('{"type":"future_metric","matchId":"demo"}')).toEqual({
      kind: "unknown_event",
      type: "future_metric",
    });

    // Invalid JSON handled cleanly
    expect(parseWsFrame("{bad json").kind).toBe("invalid_json");

    // Malformed known event reports invalid_payload
    const badBall = parseWsFrame(JSON.stringify({ type: "ball", matchId: "demo" }));
    expect(badBall.kind).toBe("invalid_payload");
  });
});
