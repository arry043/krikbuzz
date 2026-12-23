import { z } from "zod";
import {
  BallSeqSchema,
  CycleIdSchema,
  DeliveryInOverSchema,
  InningsNoSchema,
  IsoTimestampSchema,
  LegalBallInOverSchema,
  MatchIdSchema,
  NonNegativeIntSchema,
  OverNoSchema,
  PlayerNameSchema,
} from "../common/primitives";
import { ScoreSchema } from "./score";

export const ExtraTypeSchema = z.enum(["wide", "no_ball", "bye", "leg_bye"]);
export type ExtraType = z.infer<typeof ExtraTypeSchema>;

export const DismissalKindSchema = z.enum([
  "bowled",
  "caught",
  "lbw",
  "run_out",
  "stumped",
  "hit_wicket",
]);
export type DismissalKind = z.infer<typeof DismissalKindSchema>;

export const DismissalSchema = z
  .object({
    kind: DismissalKindSchema,
    batter: PlayerNameSchema,
    creditedBowler: PlayerNameSchema.nullable(),
    fielders: z.array(PlayerNameSchema),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.kind === "run_out" && d.creditedBowler !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["creditedBowler"],
        message: "Run-out dismissals must not credit a bowler",
      });
    }
  });
export type Dismissal = z.infer<typeof DismissalSchema>;

export const ShotDataSchema = z
  .object({
    type: z.string().trim().min(1).max(60).optional(),
    direction: z.number().finite().min(0).max(360).optional(),
    distance: z.number().finite().min(0).max(200).optional(),
  })
  .strict();
export type ShotData = z.infer<typeof ShotDataSchema>;

export const BallBaseSchema = z
  .object({
    type: z.literal("ball"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    seq: BallSeqSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    ball: LegalBallInOverSchema,
    deliveryInOver: DeliveryInOverSchema,
    striker: PlayerNameSchema,
    nonStriker: PlayerNameSchema,
    bowler: PlayerNameSchema,
    runs: NonNegativeIntSchema,
    batRuns: NonNegativeIntSchema,
    extras: NonNegativeIntSchema,
    extraType: ExtraTypeSchema.nullable(),
    isLegal: z.boolean(),
    isWicket: z.boolean(),
    dismissal: DismissalSchema.nullable(),
    shot: ShotDataSchema.nullable().optional(),
    score: ScoreSchema,
    timestamp: IsoTimestampSchema,
  })
  .strict();

export function validateBallInvariants(
  ball: z.infer<typeof BallBaseSchema>,
  ctx: z.RefinementCtx,
): void {
  if (ball.runs !== ball.batRuns + ball.extras) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["runs"],
      message: "runs must equal batRuns + extras",
    });
  }

  if (ball.striker === ball.nonStriker) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["nonStriker"],
      message: "striker and nonStriker must be distinct players",
    });
  }

  if (ball.isWicket && ball.dismissal === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dismissal"],
      message: "dismissal must be present when isWicket is true",
    });
  }

  if (!ball.isWicket && ball.dismissal !== null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dismissal"],
      message: "dismissal must be null when isWicket is false",
    });
  }

  if (ball.extraType === null) {
    if (ball.extras !== 0 || !ball.isLegal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["extraType"],
        message: "When extraType is null, extras must be 0 and isLegal must be true",
      });
    }
  } else {
    if (ball.extras <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["extras"],
        message: "extras must be positive when extraType is set",
      });
    }
    if ((ball.extraType === "wide" || ball.extraType === "no_ball") && ball.isLegal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["isLegal"],
        message: `${ball.extraType} cannot count as a legal delivery`,
      });
    }
    if ((ball.extraType === "bye" || ball.extraType === "leg_bye") && !ball.isLegal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["isLegal"],
        message: `${ball.extraType} must count as a legal delivery`,
      });
    }
  }
}

/**
 * Canonical Ball schema shared across REST replay, native WebSocket, and admin simulate.
 */
export const BallSchema = BallBaseSchema.superRefine(validateBallInvariants);
export type Ball = z.infer<typeof BallSchema>;
