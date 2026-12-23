import { z } from "zod";
import {
  BallSeqSchema,
  CursorSeqSchema,
  CycleIdSchema,
  EventIdSchema,
  InningsNoSchema,
  IsoTimestampSchema,
  MatchIdSchema,
  MessageIdSchema,
  NonNegativeIntSchema,
  OverNoSchema,
  PredictionBucketSchema,
} from "../common/primitives";
import { ChatMessageSchema } from "../chat/chat.contracts";
import { CommentaryStatusSchema, InningsHighlightSchema } from "../commentary/commentary.contracts";
import { BallBaseSchema, validateBallInvariants } from "../cricket/ball";
import { ScoreSchema } from "../cricket/score";
import { MatchResultSchema } from "../matches/matches.contracts";

/**
 * WebSocket query parameters: /ws?matchId=<id>&since=<seq>
 */
export const WsConnectionQuerySchema = z
  .object({
    matchId: MatchIdSchema,
    since: CursorSeqSchema.default(0),
  })
  .strict();
export type WsConnectionQuery = z.infer<typeof WsConnectionQuerySchema>;

const OptionalEventId = { eventId: EventIdSchema.optional() };

export const WsBallEventObjectSchema = BallBaseSchema.extend(OptionalEventId);
export const WsBallEventSchema = WsBallEventObjectSchema.superRefine(validateBallInvariants);

export const WsSyncCompleteEventSchema = z
  .object({
    type: z.literal("sync_complete"),
    matchId: MatchIdSchema,
    lastSeq: CursorSeqSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsHeartbeatEventSchema = z
  .object({
    type: z.literal("heartbeat"),
    matchId: MatchIdSchema,
    lastSeq: CursorSeqSchema,
    timestamp: IsoTimestampSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsCommentaryEventSchema = z
  .object({
    type: z.literal("commentary"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    ballSeq: BallSeqSchema,
    line: z.string().min(1).max(500),
    status: CommentaryStatusSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsPredictionLockedEventSchema = z
  .object({
    type: z.literal("prediction_locked"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    firstSeq: BallSeqSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsOverCompleteEventSchema = z
  .object({
    type: z.literal("over_complete"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    over: OverNoSchema,
    runs: NonNegativeIntSchema,
    bucket: PredictionBucketSchema,
    finalSeq: BallSeqSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsLeaderboardEventSchema = z
  .object({
    type: z.literal("leaderboard"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    revision: CursorSeqSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsChatEventSchema = z
  .object({
    type: z.literal("chat"),
    matchId: MatchIdSchema,
    message: ChatMessageSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsChatRemovedEventSchema = z
  .object({
    type: z.literal("chat_removed"),
    matchId: MatchIdSchema,
    messageId: MessageIdSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsInningsCompleteEventSchema = z
  .object({
    type: z.literal("innings_complete"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    finalSeq: BallSeqSchema,
    score: ScoreSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsInningsSummaryEventSchema = z
  .object({
    type: z.literal("innings_summary"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    innings: InningsNoSchema,
    paragraph: z.string().min(1).max(1200),
    highlights: z.array(InningsHighlightSchema).length(3),
    ...OptionalEventId,
  })
  .strict();

export const WsMatchCompleteEventSchema = z
  .object({
    type: z.literal("match_complete"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    finalSeq: BallSeqSchema,
    result: MatchResultSchema,
    ...OptionalEventId,
  })
  .strict();

export const WsMatchStartedEventSchema = z
  .object({
    type: z.literal("match_started"),
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema,
    startSeq: BallSeqSchema,
    ...OptionalEventId,
  })
  .strict();

/**
 * Discriminated union of all 13 documented WebSocket server event types.
 */
export const WsServerEventSchema = z
  .discriminatedUnion("type", [
    WsBallEventObjectSchema,
    WsSyncCompleteEventSchema,
    WsHeartbeatEventSchema,
    WsCommentaryEventSchema,
    WsPredictionLockedEventSchema,
    WsOverCompleteEventSchema,
    WsLeaderboardEventSchema,
    WsChatEventSchema,
    WsChatRemovedEventSchema,
    WsInningsCompleteEventSchema,
    WsInningsSummaryEventSchema,
    WsMatchCompleteEventSchema,
    WsMatchStartedEventSchema,
  ])
  .superRefine((event, ctx) => {
    if (event.type === "ball") {
      validateBallInvariants(event, ctx);
    }
  });

export type WsServerEvent = z.infer<typeof WsServerEventSchema>;
export type WsEventType = WsServerEvent["type"];

export const KNOWN_WS_EVENT_TYPES = [
  "ball",
  "sync_complete",
  "heartbeat",
  "commentary",
  "prediction_locked",
  "over_complete",
  "leaderboard",
  "chat",
  "chat_removed",
  "innings_complete",
  "innings_summary",
  "match_complete",
  "match_started",
] as const;
