import { z } from "zod";
import {
  CursorSeqSchema,
  CycleIdSchema,
  MatchIdSchema,
  NonNegativeIntSchema,
  PositiveIntSchema,
  UserIdSchema,
} from "../common/primitives";

export const LeaderboardScopeSchema = z.enum(["cycle", "all"]);
export type LeaderboardScope = z.infer<typeof LeaderboardScopeSchema>;

export const LeaderboardEntrySchema = z
  .object({
    rank: PositiveIntSchema,
    userId: UserIdSchema,
    name: z.string().min(1).max(50),
    avatar: z.string().url().nullable(),
    points: NonNegativeIntSchema,
    exact: NonNegativeIntSchema,
    close: NonNegativeIntSchema,
    misses: NonNegativeIntSchema,
    streak: NonNegativeIntSchema,
  })
  .strict();
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

export const LeaderboardResponseSchema = z
  .object({
    matchId: MatchIdSchema,
    cycleId: CycleIdSchema.nullable(),
    revision: CursorSeqSchema,
    leaderboard: z.array(LeaderboardEntrySchema),
  })
  .strict();
export type LeaderboardResponse = z.infer<typeof LeaderboardResponseSchema>;
