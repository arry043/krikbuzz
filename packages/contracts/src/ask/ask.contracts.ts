import { z } from "zod";
import { CycleIdSchema, CursorSeqSchema } from "../common/primitives";

export const AskQuestionRequestSchema = z
  .object({
    question: z
      .string()
      .transform((v) => v.trim())
      .pipe(z.string().min(1).max(500)),
    cycleId: CycleIdSchema.optional(),
    asOfSeq: CursorSeqSchema.optional(),
  })
  .strict();
export type AskQuestionRequest = z.infer<typeof AskQuestionRequestSchema>;

/**
 * Exact public Ask response shape (API_CONTRACT.md Section 5).
 * Both grounded answers and honest refusals use {"answer":"..."}.
 */
export const AskQuestionResponseSchema = z
  .object({
    answer: z.string().min(1),
  })
  .strict();
export type AskQuestionResponse = z.infer<typeof AskQuestionResponseSchema>;
