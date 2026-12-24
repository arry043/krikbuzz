import { loadEnv } from "../utilities/lib.mjs";

const env = loadEnv();
const dbUrl = process.env.DATABASE_URL || env.DATABASE_URL;

const { createPrismaClient, findBallsInRange, getMatchScorecard, toSafeNumber } =
  await import("../../packages/database/dist/index.js");

const prisma = createPrismaClient({ connectionString: dbUrl });
try {
  const state = await prisma.matchState.findUnique({
    where: { match_id: "demo" },
    include: { ref_cycle_id: true },
  });
  if (!state) throw new Error("demo match_state missing");

  const lastSeq = toSafeNumber(state.last_seq, "last_seq");
  const balls = await findBallsInRange(prisma, {
    matchId: "demo",
    sinceSeq: 0n,
    highWatermark: state.last_seq,
  });

  if (balls.length !== lastSeq) {
    throw new Error(`Sequence gap detected: expected ${lastSeq} balls, found ${balls.length}`);
  }
  for (let i = 0; i < balls.length; i++) {
    if (balls[i].seq !== i + 1) {
      throw new Error(`Sequence mismatch at index ${i}: expected ${i + 1}, got ${balls[i].seq}`);
    }
  }

  const scorecard = await getMatchScorecard(prisma, "demo", state.ref_cycle_id.cycle_no);
  const currentInnings = scorecard?.innings.find(
    (i) => i.innings === (state.snapshot?.innings ?? 1),
  );
  if (currentInnings) {
    const batRunsSum = currentInnings.batting.reduce((s, b) => s + b.runs, 0);
    const reconciledTotal = batRunsSum + currentInnings.extras.total;
    if (reconciledTotal !== currentInnings.score.runs) {
      throw new Error(
        `Runs reconciliation mismatch: batter(${batRunsSum}) + extras(${currentInnings.extras.total}) = ${reconciledTotal} !== score(${currentInnings.score.runs})`,
      );
    }
  }

  console.log(
    `db:verify:match PASS — match=demo, cycle=${state.ref_cycle_id.cycle_no}, contiguousSeq=1..${lastSeq}, scorecardReconciled=true`,
  );
} finally {
  await prisma.$disconnect();
}
