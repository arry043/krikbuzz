import fs from "node:fs";
import path from "node:path";

const {
  applyDelivery,
  createDeterministicRng,
  createInningsInitialState,
  generateT20DeliveryOutcome,
} = await import("../../packages/cricket-engine/dist/index.js");

const { DEMO_TEAMS } = await import("../../packages/database/dist/index.js").catch(() => ({
  DEMO_TEAMS: null,
}));

const INDIA_ID = DEMO_TEAMS?.[0]?.id ?? "10000000-0000-4000-8000-000000000001";
const AUS_ID = DEMO_TEAMS?.[1]?.id ?? "10000000-0000-4000-8000-000000000002";

function makePlayer(id, name, order, bowlingType, role) {
  return {
    id,
    name,
    skill: {
      schemaVersion: 1,
      simulated: true,
      role,
      battingOrder: order,
      battingAggression: 0.8,
      battingAbility: 0.8,
      bowlingAbility: bowlingType ? 0.84 : 0.1,
      bowlingType,
      bowlingEligible: bowlingType !== null,
      isWicketkeeper: role === "wicketkeeper",
      isCaptain: order === 1,
    },
  };
}

const ROSTER = {
  schemaVersion: 1,
  simulated: true,
  oversPerInnings: 20,
  playersPerTeam: 11,
  initialBattingTeamId: INDIA_ID,
  initialBowlingTeamId: AUS_ID,
  teams: {
    [INDIA_ID]: {
      id: INDIA_ID,
      name: "India",
      shortCode: "IND",
      players: [
        makePlayer("i1", "Rohit Sharma", 1, null, "batter"),
        makePlayer("i2", "Yashasvi Jaiswal", 2, null, "batter"),
        makePlayer("i3", "Virat Kohli", 3, null, "batter"),
        makePlayer("i4", "Suryakumar Yadav", 4, null, "batter"),
        makePlayer("i5", "Rishabh Pant", 5, null, "wicketkeeper"),
        makePlayer("i6", "Hardik Pandya", 6, "pace", "allrounder"),
        makePlayer("i7", "Ravindra Jadeja", 7, "spin", "allrounder"),
        makePlayer("i8", "Axar Patel", 8, "spin", "allrounder"),
        makePlayer("i9", "Kuldeep Yadav", 9, "spin", "bowler"),
        makePlayer("i10", "Jasprit Bumrah", 10, "pace", "bowler"),
        makePlayer("i11", "Arshdeep Singh", 11, "pace", "bowler"),
      ],
    },
    [AUS_ID]: {
      id: AUS_ID,
      name: "Australia",
      shortCode: "AUS",
      players: [
        makePlayer("a1", "Travis Head", 1, "spin", "batter"),
        makePlayer("a2", "Mitchell Marsh", 2, "pace", "allrounder"),
        makePlayer("a3", "Glenn Maxwell", 3, "spin", "allrounder"),
        makePlayer("a4", "Marcus Stoinis", 4, "pace", "allrounder"),
        makePlayer("a5", "Tim David", 5, null, "batter"),
        makePlayer("a6", "Josh Inglis", 6, null, "wicketkeeper"),
        makePlayer("a7", "Pat Cummins", 7, "pace", "bowler"),
        makePlayer("a8", "Mitchell Starc", 8, "pace", "bowler"),
        makePlayer("a9", "Adam Zampa", 9, "spin", "bowler"),
        makePlayer("a10", "Josh Hazlewood", 10, "pace", "bowler"),
        makePlayer("a11", "Nathan Ellis", 11, "pace", "bowler"),
      ],
    },
  },
};

const MATCHES = 1000;
const firstInningsScores = [];
let totalDeliveries = 0;
let totalFours = 0;
let totalSixes = 0;
let totalWides = 0;
let totalNoBalls = 0;
let chaseWins = 0;
let ties = 0;
let allOuts = 0;

const startMs = Date.now();

for (let i = 1; i <= MATCHES; i++) {
  const rng = createDeterministicRng(`bench-${i}`, 0n);
  let s1 = createInningsInitialState({
    roster: ROSTER,
    innings: 1,
    battingTeamId: INDIA_ID,
    bowlingTeamId: AUS_ID,
    target: null,
  });

  while (true) {
    const out = generateT20DeliveryOutcome(s1, ROSTER, rng);
    const res = applyDelivery(s1, ROSTER, out, rng);
    totalDeliveries++;
    if (out.extraType === "wide") totalWides++;
    if (out.extraType === "no_ball") totalNoBalls++;
    if (out.batRuns === 4 && out.extraType === null) totalFours++;
    if (out.batRuns === 6 && out.extraType === null) totalSixes++;
    s1 = res.nextState;
    if (res.inningsCompleted) break;
  }

  firstInningsScores.push(s1.runs);
  if (s1.wickets >= 10) allOuts++;

  let s2 = createInningsInitialState({
    roster: ROSTER,
    innings: 2,
    battingTeamId: AUS_ID,
    bowlingTeamId: INDIA_ID,
    target: s1.runs + 1,
  });

  while (true) {
    const out = generateT20DeliveryOutcome(s2, ROSTER, rng);
    const res = applyDelivery(s2, ROSTER, out, rng);
    totalDeliveries++;
    if (out.extraType === "wide") totalWides++;
    if (out.extraType === "no_ball") totalNoBalls++;
    if (out.batRuns === 4 && out.extraType === null) totalFours++;
    if (out.batRuns === 6 && out.extraType === null) totalSixes++;
    s2 = res.nextState;
    if (res.matchCompleted) {
      if (res.matchResult?.outcome === "tie") ties++;
      else if (res.matchResult?.winnerTeamId === AUS_ID) chaseWins++;
      break;
    }
  }
}

const durationMs = Date.now() - startMs;
firstInningsScores.sort((a, b) => a - b);
const avgFirst = (firstInningsScores.reduce((a, b) => a + b, 0) / MATCHES).toFixed(2);
const medianFirst = firstInningsScores[Math.floor(MATCHES / 2)];
const widePct = ((totalWides / totalDeliveries) * 100).toFixed(2);
const nbPct = ((totalNoBalls / totalDeliveries) * 100).toFixed(2);
const chasePct = ((chaseWins / MATCHES) * 100).toFixed(1);

const report = `# PHASE-04 Deterministic Engine Benchmark (1,000 Matches)

- **Matches Simulated**: ${MATCHES}
- **Elapsed Time**: ${durationMs} ms (${(totalDeliveries / (durationMs / 1000)).toFixed(0)} deliveries/sec)
- **Average 1st Innings Score**: ${avgFirst}
- **Median 1st Innings Score**: ${medianFirst}
- **Min / Max 1st Innings Score**: ${firstInningsScores[0]} / ${firstInningsScores[MATCHES - 1]}
- **Chase Success Rate**: ${chasePct}% (${chaseWins}/${MATCHES}, Ties: ${ties})
- **1st Innings All-Outs**: ${allOuts}/${MATCHES}
- **Total Deliveries**: ${totalDeliveries} (Fours: ${totalFours}, Sixes: ${totalSixes}, Wides: ${widePct}%, No-balls: ${nbPct}%)
`;

fs.mkdirSync(path.resolve("docs/reports"), { recursive: true });
fs.writeFileSync(path.resolve("docs/reports/phase-04-engine-benchmark.md"), report);
console.log(report);
