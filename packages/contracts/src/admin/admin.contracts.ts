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
