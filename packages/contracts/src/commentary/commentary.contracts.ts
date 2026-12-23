import { z } from "zod";
import {
  BallSeqSchema,
  CycleIdSchema,
  InningsNoSchema,
  PaginationCursorSchema,
} from "../common/primitives";

export const CommentaryStatusSchema = z.enum(["pending", "ready"]);
export type CommentaryStatus = z.infer<typeof CommentaryStatusSchema>;

export const CommentaryItemSchema = z
  .object({
    ballSeq: BallSeqSchema,
    line: z.string().min(1).max(500),
    status: CommentaryStatusSchema,
  })
  .strict();
export type CommentaryItem = z.infer<typeof CommentaryItemSchema>;

export const CommentaryListResponseSchema = z
  .object({
    items: z.array(CommentaryItemSchema),
    nextCursor: PaginationCursorSchema.nullable(),
  })
  .strict();
export type CommentaryListResponse = z.infer<typeof CommentaryListResponseSchema>;

export const InningsHighlightSchema = z
  .object({
    text: z.string().min(1).max(300),
    ballSeqs: z.array(BallSeqSchema).min(1),
  })
  .strict();
export type InningsHighlight = z.infer<typeof InningsHighlightSchema>;

export const SummaryStatusSchema = z.enum(["pending", "ready"]);
export type SummaryStatus = z.infer<typeof SummaryStatusSchema>;

export const InningsSummaryResponseSchema = z
  .object({
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    status: SummaryStatusSchema,
    paragraph: z.string().min(1).max(1200).nullable(),
    highlights: z.array(InningsHighlightSchema),
  })
  .strict()
  .superRefine((summary, ctx) => {
    if (summary.status === "pending") {
      if (summary.paragraph !== null || summary.highlights.length !== 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["status"],
          message: "Pending innings summary must have null paragraph and empty highlights",
        });
      }
    } else if (summary.status === "ready") {
      if (summary.paragraph === null || summary.highlights.length !== 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["highlights"],
          message: "Ready innings summary must have a paragraph and exactly 3 highlights",
        });
      }
    }
  });
export type InningsSummaryResponse = z.infer<typeof InningsSummaryResponseSchema>;

export const InningsHighlightsResponseSchema = z
  .object({
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    highlights: z.array(InningsHighlightSchema),
  })
  .strict();
export type InningsHighlightsResponse = z.infer<typeof InningsHighlightsResponseSchema>;
