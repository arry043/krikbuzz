import { z } from "zod";
import {
  InningsLegalBallsSchema,
  NonNegativeIntSchema,
  NullableRateSchema,
  OversStringSchema,
  formatOversFromLegalBalls,
} from "../common/primitives";

export const ScoreSchema = z
  .object({
    runs: NonNegativeIntSchema,
    wickets: z.number().int().min(0).max(10),
    legalBalls: InningsLegalBallsSchema,
    overs: OversStringSchema,
    runRate: NullableRateSchema,
  })
  .strict()
  .superRefine((score, ctx) => {
    const expectedOvers = formatOversFromLegalBalls(score.legalBalls);
    if (score.overs !== expectedOvers) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["overs"],
        message: `overs "${score.overs}" does not match legalBalls (${score.legalBalls} -> "${expectedOvers}")`,
      });
    }
    if (score.legalBalls === 0 && score.runRate !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["runRate"],
        message: "runRate must be null when legalBalls is 0",
      });
    }
  });
export type Score = z.infer<typeof ScoreSchema>;

export const ExtrasBreakdownSchema = z
  .object({
    total: NonNegativeIntSchema,
    wides: NonNegativeIntSchema,
    noBalls: NonNegativeIntSchema,
    byes: NonNegativeIntSchema,
    legByes: NonNegativeIntSchema,
  })
  .strict()
  .refine(
    (e) => e.total === e.wides + e.noBalls + e.byes + e.legByes,
    "Extras total must equal sum of wides, noBalls, byes, and legByes",
  );
export type ExtrasBreakdown = z.infer<typeof ExtrasBreakdownSchema>;
