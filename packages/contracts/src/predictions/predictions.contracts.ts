import { z } from "zod";
import {
  BallSeqSchema,
  CycleIdSchema,
  InningsNoSchema,
  MatchIdSchema,
  NonNegativeIntSchema,
  OverNoSchema,
  PaginationCursorSchema,
  PredictionBucketSchema,
  PredictionIdSchema,
} from "../common/primitives";

export const PredictionStatusSchema = z.enum(["pending", "settled", "void"]);
export type PredictionStatus = z.infer<typeof PredictionStatusSchema>;

export const SubmitPredictionRequestSchema = z
  .object({
    innings: InningsNoSchema,
    over: OverNoSchema,
    bucket: PredictionBucketSchema,
    cycleId: CycleIdSchema.optional(),
  })
  .strict();
export type SubmitPredictionRequest = z.infer<typeof SubmitPredictionRequestSchema>;

export const PredictionSchema = z
  .object({
    id: PredictionIdSchema,
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    bucket: PredictionBucketSchema,
    status: PredictionStatusSchema,
    points: z.union([z.literal(0), z.literal(3), z.literal(10)]).nullable(),
    resolvedSeq: BallSeqSchema.nullable(),
  })
  .strict()
  .superRefine((pred, ctx) => {
    if (pred.status === "pending") {
      if (pred.points !== null || pred.resolvedSeq !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["status"],
          message: "Pending predictions must have null points and null resolvedSeq",
        });
      }
    } else if (pred.status === "settled") {
      if (pred.points === null || pred.resolvedSeq === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["status"],
          message: "Settled predictions must have numeric points (0|3|10) and non-null resolvedSeq",
        });
      }
    } else if (pred.status === "void") {
      if (pred.points !== null || pred.resolvedSeq === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["status"],
          message: "Void predictions must have null points and non-null resolvedSeq",
        });
      }
    }
  });
export type Prediction = z.infer<typeof PredictionSchema>;

export const MyPredictionsResponseSchema = z
  .object({
    predictions: z.array(PredictionSchema),
    nextCursor: PaginationCursorSchema.nullable(),
  })
  .strict();
export type MyPredictionsResponse = z.infer<typeof MyPredictionsResponseSchema>;

export const PredictionDistributionResponseSchema = z
  .object({
    innings: InningsNoSchema,
    over: OverNoSchema,
    total: NonNegativeIntSchema,
    counts: z
      .object({
        "0-5": NonNegativeIntSchema,
        "6-10": NonNegativeIntSchema,
        "11+": NonNegativeIntSchema,
      })
      .strict(),
  })
  .strict();
export type PredictionDistributionResponse = z.infer<typeof PredictionDistributionResponseSchema>;
