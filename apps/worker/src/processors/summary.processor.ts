import { InningsSummaryGeneratorService } from "@krikbuzz/ai";
import {
  buildInningsEvidenceFromDb,
  persistInningsSummaryResult,
  type PrismaClient,
} from "@krikbuzz/database";
import type { InningsSummaryJobPayload } from "../queues/ai-queues";

export async function processSummaryJob(
  prisma: PrismaClient,
  generator: InningsSummaryGeneratorService,
  payload: InningsSummaryJobPayload,
): Promise<{ status: string; inningsId: string }> {
  const evidence = await buildInningsEvidenceFromDb(prisma, payload.inningsId);
  if (!evidence) {
    return { status: "missing_innings", inningsId: payload.inningsId };
  }

  const saved = await prisma.inningsSummary.findUnique({
    where: { innings_id: payload.inningsId },
    select: { status: true },
  });
  if (saved?.status === "ready") return { status: "ready", inningsId: payload.inningsId };
  const generated = await generator.generate(evidence);

  await persistInningsSummaryResult(prisma, {
    inningsId: evidence.inningsId,
    matchId: evidence.matchId,
    cycleUuid: evidence.cycleId,
    cycleNo: evidence.cycleNo,
    innings: evidence.innings,
    finalSeq: payload.finalSeq,
    paragraph: generated.paragraph,
    highlights: generated.highlights.map((h) => ({
      text: h.text,
      ballSeqs: h.ballSeqs,
    })),
    evidence: {
      method: generated.method,
      provider: generated.provider,
      candidatesUsed: generated.highlights.map((h) => h.candidateId),
      validationFailures: generated.validationFailures,
    },
    status: generated.status,
    model: `${generated.provider}:${generated.model}`,
    validator: generated.validator,
    attempts: generated.attempts,
  });

  return { status: generated.status, inningsId: payload.inningsId };
}
