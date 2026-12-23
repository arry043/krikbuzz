import { z } from "zod";
import {
  CursorSeqSchema,
  CycleIdSchema,
  InningsNoSchema,
  IsoTimestampSchema,
  MatchIdSchema,
  NullableRateSchema,
  OverNoSchema,
  PlayerNameSchema,
  PositiveIntSchema,
  TeamNameSchema,
} from "../common/primitives";
import { BallSchema, type Ball } from "../cricket/ball";
import { ScoreSchema } from "../cricket/score";

export const MatchFormatSchema = z.enum(["T20"]);
export type MatchFormat = z.infer<typeof MatchFormatSchema>;

export const MatchStatusSchema = z.enum(["live", "completed", "scheduled"]);
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export const PredictionWindowStatusSchema = z.enum(["open", "locked", "closed"]);
export type PredictionWindowStatus = z.infer<typeof PredictionWindowStatusSchema>;

export const PredictionWindowSchema = z
  .object({
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    status: PredictionWindowStatusSchema,
  })
  .strict();
export type PredictionWindow = z.infer<typeof PredictionWindowSchema>;

export const MatchResultSchema = z
  .object({
    outcome: z.enum(["win", "tie"]),
    winner: TeamNameSchema.nullable(),
    marginText: z.string().min(1).max(160),
  })
  .strict();
export type MatchResult = z.infer<typeof MatchResultSchema>;

export const MatchSummarySchema = z
  .object({
    id: MatchIdSchema,
    title: z.string().min(1).max(120),
    format: MatchFormatSchema,
    simulated: z.boolean(),
    status: MatchStatusSchema,
    cycleId: CycleIdSchema,
    lastSeq: CursorSeqSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    battingTeam: TeamNameSchema,
    bowlingTeam: TeamNameSchema,
    striker: PlayerNameSchema,
    nonStriker: PlayerNameSchema,
    bowler: PlayerNameSchema,
    target: PositiveIntSchema.nullable(),
    requiredRunRate: NullableRateSchema,
    score: ScoreSchema,
    predictionWindow: PredictionWindowSchema.nullable(),
    result: MatchResultSchema.nullable().optional(),
    updatedAt: IsoTimestampSchema,
  })
  .strict();
export type MatchSummary = z.infer<typeof MatchSummarySchema>;

export const MatchesListResponseSchema = z
  .object({
    matches: z.array(MatchSummarySchema),
  })
  .strict();
export type MatchesListResponse = z.infer<typeof MatchesListResponseSchema>;

export const MatchBallsResponseSchema = z
  .object({
    balls: z.array(BallSchema),
  })
  .strict();
export type MatchBallsResponse = z.infer<typeof MatchBallsResponseSchema>;

/**
 * POST /api/matches/:id/simulate allows empty body or {}.
 */
export const SimulateRequestSchema = z.object({}).strict().optional();
export type SimulateRequest = z.infer<typeof SimulateRequestSchema>;

export const SimulateResponseSchema = BallSchema;
export type SimulateResponse = Ball;
