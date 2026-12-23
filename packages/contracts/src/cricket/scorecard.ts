import { z } from "zod";
import {
  BallSeqSchema,
  CycleIdSchema,
  CursorSeqSchema,
  InningsNoSchema,
  NonNegativeIntSchema,
  NullableRateSchema,
  OverNoSchema,
  OversStringSchema,
  PlayerNameSchema,
  TeamNameSchema,
  TeamShortCodeSchema,
} from "../common/primitives";
import { DismissalSchema } from "./ball";
import { ExtrasBreakdownSchema, ScoreSchema } from "./score";

export const TeamSchema = z
  .object({
    name: TeamNameSchema,
    shortCode: TeamShortCodeSchema,
  })
  .strict();
export type Team = z.infer<typeof TeamSchema>;

export const BattingEntrySchema = z
  .object({
    player: PlayerNameSchema,
    runs: NonNegativeIntSchema,
    balls: NonNegativeIntSchema,
    fours: NonNegativeIntSchema,
    sixes: NonNegativeIntSchema,
    strikeRate: NullableRateSchema,
    isOut: z.boolean(),
    onStrike: z.boolean(),
    dismissalText: z.string().max(160).nullable(),
    dismissal: DismissalSchema.nullable(),
  })
  .strict();
export type BattingEntry = z.infer<typeof BattingEntrySchema>;

export const BowlingEntrySchema = z
  .object({
    player: PlayerNameSchema,
    overs: OversStringSchema,
    legalBalls: z.number().int().min(0).max(24),
    maidens: NonNegativeIntSchema,
    runs: NonNegativeIntSchema,
    wickets: z.number().int().min(0).max(10),
    economy: NullableRateSchema,
    isCurrentBowler: z.boolean(),
  })
  .strict();
export type BowlingEntry = z.infer<typeof BowlingEntrySchema>;

export const FallOfWicketSchema = z
  .object({
    wicketNumber: z.number().int().min(1).max(10),
    runs: NonNegativeIntSchema,
    overs: OversStringSchema,
    batter: PlayerNameSchema,
    seq: BallSeqSchema,
  })
  .strict();
export type FallOfWicket = z.infer<typeof FallOfWicketSchema>;

export const PartnershipSchema = z
  .object({
    batters: z.tuple([PlayerNameSchema, PlayerNameSchema]),
    runs: NonNegativeIntSchema,
    balls: NonNegativeIntSchema,
    startSeq: BallSeqSchema,
    endSeq: BallSeqSchema.nullable(),
  })
  .strict();
export type Partnership = z.infer<typeof PartnershipSchema>;

export const InningsScorecardSchema = z
  .object({
    innings: InningsNoSchema,
    team: TeamNameSchema,
    score: ScoreSchema,
    batting: z.array(BattingEntrySchema),
    bowling: z.array(BowlingEntrySchema),
    extras: ExtrasBreakdownSchema,
    fallOfWickets: z.array(FallOfWicketSchema),
    yetToBat: z.array(PlayerNameSchema),
  })
  .strict();
export type InningsScorecard = z.infer<typeof InningsScorecardSchema>;

export const ScorecardResponseSchema = z
  .object({
    cycleId: CycleIdSchema,
    lastSeq: CursorSeqSchema,
    innings: z.array(InningsScorecardSchema),
  })
  .strict();
export type ScorecardResponse = z.infer<typeof ScorecardResponseSchema>;

export const PartnershipsResponseSchema = z
  .object({
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    partnerships: z.array(PartnershipSchema),
  })
  .strict();
export type PartnershipsResponse = z.infer<typeof PartnershipsResponseSchema>;

export const OverBarSchema = z
  .object({
    innings: InningsNoSchema,
    over: OverNoSchema,
    runs: NonNegativeIntSchema,
    wickets: z.number().int().min(0).max(10),
    legalBalls: z.number().int().min(0).max(6),
    isPartial: z.boolean(),
  })
  .strict();
export type OverBar = z.infer<typeof OverBarSchema>;

export const ScoringDistributionSchema = z
  .object({
    dots: NonNegativeIntSchema,
    singles: NonNegativeIntSchema,
    doubles: NonNegativeIntSchema,
    triples: NonNegativeIntSchema,
    fours: NonNegativeIntSchema,
    sixes: NonNegativeIntSchema,
    extras: NonNegativeIntSchema,
  })
  .strict();
export type ScoringDistribution = z.infer<typeof ScoringDistributionSchema>;

export const MatchStatisticsResponseSchema = z
  .object({
    cycleId: CycleIdSchema,
    lastSeq: CursorSeqSchema,
    overs: z.array(OverBarSchema),
    scoringDistribution: ScoringDistributionSchema,
    shots: z.array(
      z
        .object({
          seq: BallSeqSchema,
          batter: PlayerNameSchema,
          runs: NonNegativeIntSchema,
          direction: z.number().finite().min(0).max(360).nullable(),
          distance: z.number().finite().min(0).max(200).nullable(),
        })
        .strict(),
    ),
    momentum: z.array(
      z
        .object({
          seq: BallSeqSchema,
          rollingRuns: NonNegativeIntSchema,
          isWicket: z.boolean(),
        })
        .strict(),
    ),
  })
  .strict();
export type MatchStatisticsResponse = z.infer<typeof MatchStatisticsResponseSchema>;
