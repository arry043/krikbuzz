import { z } from "zod";

export const AdminRemoveChatRequestSchema = z
  .object({
    reason: z
      .string()
      .transform((v) => v.trim())
      .pipe(z.string().min(1).max(300)),
  })
  .strict();
export type AdminRemoveChatRequest = z.infer<typeof AdminRemoveChatRequestSchema>;

export const AdminResolveReportRequestSchema = z
  .object({
    action: z.enum(["resolve", "dismiss", "remove_message"]),
    reason: z.string().trim().min(1).max(300),
  })
  .strict();
export type AdminResolveReportRequest = z.infer<typeof AdminResolveReportRequestSchema>;

export const AdminRestrictUserRequestSchema = z
  .object({
    durationMinutes: z.number().int().min(1).max(43200).nullable(),
    reason: z.string().trim().min(1).max(300),
  })
  .strict();
export type AdminRestrictUserRequest = z.infer<typeof AdminRestrictUserRequestSchema>;

export const AdminSimulatorStepRequestSchema = z
  .object({
    matchId: z.string().trim().min(1).max(64).default("demo"),
    commandId: z.string().trim().min(4).max(120),
    expectedCycleId: z.number().int().min(1).optional(),
    expectedSeq: z.number().int().min(0).optional(),
    reason: z.string().trim().min(1).max(300),
  })
  .strict();
export type AdminSimulatorStepRequest = z.infer<typeof AdminSimulatorStepRequestSchema>;
