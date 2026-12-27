import { CommentaryGeneratorService } from "@krikbuzz/ai";
import {
  buildCommentaryFactPacket,
  persistCommentaryResult,
  type PrismaClient,
} from "@krikbuzz/database";
import type { CommentaryJobPayload } from "../queues/ai-queues";

export async function processCommentaryJob(
  prisma: PrismaClient,
  generator: CommentaryGeneratorService,
  payload: CommentaryJobPayload,
): Promise<{ status: string; ballSeq: number }> {
  const facts = await buildCommentaryFactPacket(prisma, payload.matchId, payload.ballSeq);
  if (!facts) {
    return { status: "missing_ball", ballSeq: payload.ballSeq };
  }

  const saved = await prisma.commentary.findUnique({
    where: { ball_id: facts.ballId },
    select: { status: true },
  });
  if (saved?.status === "ready") return { status: "ready", ballSeq: payload.ballSeq };
  const generated = await generator.generate(facts);

  await persistCommentaryResult(prisma, {
    ballId: facts.ballId,
    matchId: facts.matchId,
    cycleUuid: facts.cycleId,
    cycleNo: facts.cycleNo,
    ballSeq: facts.ballSeq,
    line: generated.line,
    status: generated.status,
    model: `${generated.provider}:${generated.model}`,
    validator: generated.validator,
    evidence: {
      method: generated.method,
      provider: generated.provider,
      scoreAfter: facts.scoreAfter,
      validationFailures: generated.validationFailures,
    },
    attempts: generated.attempts,
    emitRealtime: generated.status === "ready",
  });

  return { status: generated.status, ballSeq: payload.ballSeq };
}
