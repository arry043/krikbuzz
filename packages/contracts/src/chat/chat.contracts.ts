import { z } from "zod";
import {
  IsoTimestampSchema,
  MatchIdSchema,
  MessageIdSchema,
  PaginationCursorSchema,
  ReportIdSchema,
} from "../common/primitives";
import { PublicFanSchema } from "../auth/auth.contracts";

/**
 * POST /api/matches/:id/chat accepts 1–500 trimmed plain-text characters (Unicode, Hindi, emoji).
 */
export const ChatTextSchema = z
  .string()
  .transform((v) => v.trim())
  .pipe(z.string().min(1).max(500));

export const PostChatRequestSchema = z
  .object({
    text: ChatTextSchema,
  })
  .strict();
export type PostChatRequest = z.infer<typeof PostChatRequestSchema>;

export const ChatMessageSchema = z
  .object({
    id: MessageIdSchema,
    matchId: MatchIdSchema,
    author: PublicFanSchema,
    text: z.string().min(1).max(500),
    createdAt: IsoTimestampSchema,
  })
  .strict();
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ChatHistoryResponseSchema = z
  .object({
    messages: z.array(ChatMessageSchema),
    nextCursor: PaginationCursorSchema.nullable(),
  })
  .strict();
export type ChatHistoryResponse = z.infer<typeof ChatHistoryResponseSchema>;

export const ReportChatMessageRequestSchema = z
  .object({
    reason: z
      .string()
      .transform((v) => v.trim())
      .pipe(z.string().min(1).max(300)),
  })
  .strict();
export type ReportChatMessageRequest = z.infer<typeof ReportChatMessageRequestSchema>;

export const ReportChatMessageResponseSchema = z
  .object({
    reportId: ReportIdSchema,
  })
  .strict();
export type ReportChatMessageResponse = z.infer<typeof ReportChatMessageResponseSchema>;
