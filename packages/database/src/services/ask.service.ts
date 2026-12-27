import { formatOvers } from "@krikbuzz/cricket-engine";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "../client";
import { toSafeNumber } from "../transactions/../utilities/bigint";

export interface AskExecutionInput {
  matchId: string;
  question: string;
  intent: string;
  scope: {
    cycle: "CURRENT" | "HISTORICAL";
    cycleId?: number;
    innings: 1 | 2 | "ALL";
  };
  parameters: {
    playerName?: string;
    overNo?: number;
  };
  language: "en" | "hi";
  asOfSeq?: number;
}

export interface AskExecutionResult {
  status: "answered" | "clarification_required" | "unsupported" | "data_unavailable";
  answer: string;
  intent: string;
  evidence: {
    matchId: string;
    cycleId: number;
    cycleUuid: string;
    inningsScope: 1 | 2 | "ALL";
    sourceSeq: number;
    asOf: string;
    fn: string;
    result: Record<string, unknown>;
  };
}

function round2(n: number): string {
  return (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
}

export async function executeGroundedAskQuery(
  prisma: PrismaClient,
  input: AskExecutionInput,
): Promise<AskExecutionResult | null> {
  const match = await prisma.match.findUnique({
    where: { id: input.matchId },
    select: { id: true },
  });
  if (!match) return null;

  return prisma.$transaction(
    async (tx) => {
      const state = await tx.matchState.findUnique({
        where: { match_id: input.matchId },
        select: { cycle_id: true, last_seq: true, snapshot: true },
      });
      if (!state) return null;

      const cycle = input.scope.cycleId
        ? await tx.matchCycle.findUnique({
            where: {
              match_id_cycle_no: { match_id: input.matchId, cycle_no: input.scope.cycleId },
            },
          })
        : await tx.matchCycle.findUnique({
            where: { id: state.cycle_id },
          });
      if (!cycle) return null;

      const currentSeq = toSafeNumber(state.last_seq, "last_seq");
      const sourceSeq =
        input.asOfSeq !== undefined && input.asOfSeq <= currentSeq ? input.asOfSeq : currentSeq;
      const asOf = new Date().toISOString();

      const baseEvidence = (fn: string, result: Record<string, unknown>) => ({
        matchId: input.matchId,
        cycleId: cycle.cycle_no,
        cycleUuid: cycle.id,
        inningsScope: input.scope.innings,
        sourceSeq,
        asOf,
        fn,
        result,
      });

      if (input.intent === "UNSUPPORTED") {
        return {
          status: "unsupported",
          answer:
            input.language === "hi"
              ? "मैं केवल इस दर्ज क्रिकेट मैच के स्कोर, खिलाड़ियों, ओवरों और आंकड़ों से जुड़े सवालों के जवाब दे सकता हूँ।"
              : "I can answer questions about this recorded cricket match, including scores, players, overs, and match statistics.",
          intent: input.intent,
          evidence: baseEvidence("refuseUnsupported", { reason: "out_of_scope" }),
        };
      }

      if (input.intent === "DATA_UNAVAILABLE") {
        return {
          status: "data_unavailable",
          answer:
            input.language === "hi"
              ? "यह आँकड़ा इस सिम्युलेटेड मैच के लिए दर्ज नहीं है।"
              : "That statistic is not recorded for this simulated match.",
          intent: input.intent,
          evidence: baseEvidence("dataUnavailable", { reason: "unrecorded_metric" }),
        };
      }

      if (input.intent === "CLARIFICATION_REQUIRED") {
        return {
          status: "clarification_required",
          answer:
            input.language === "hi"
              ? "कृपया बताएं कि आप किस खिलाड़ी के बारे में पूछ रहे हैं?"
              : "Which player would you like to know about?",
          intent: input.intent,
          evidence: baseEvidence("clarifyEntity", { reason: "ambiguous_pronoun" }),
        };
      }

      const [inningsList, teams, players] = await Promise.all([
        tx.innings.findMany({
          where: {
            cycle_id: cycle.id,
            ...(input.scope.innings !== "ALL" ? { innings_no: input.scope.innings } : {}),
          },
          orderBy: { innings_no: "asc" },
        }),
        tx.team.findMany({
          where: { id: { in: [cycle.team_a, cycle.team_b] } },
          select: { id: true, name: true, short_code: true },
        }),
        tx.player.findMany({ select: { id: true, name: true, team_id: true } }),
      ]);

      const teamMap = new Map(teams.map((t) => [t.id, t]));
      const playerMap = new Map(players.map((p) => [p.id, p]));
      const inningsIds = inningsList.map((i) => i.id);
      const activeInnings = inningsList[inningsList.length - 1] ?? null;

      // Resolve optional player name against cycle roster
      const rosterObj = cycle.roster as {
        teams?: Record<string, { players?: Array<{ id: string; name: string }> }>;
      } | null;
      const rosterPlayers: Array<{ id: string; name: string }> = [];
      if (rosterObj?.teams) {
        for (const t of Object.values(rosterObj.teams)) {
          for (const p of t.players ?? []) rosterPlayers.push(p);
        }
      }

      if (input.parameters.playerName) {
        const needle = input.parameters.playerName.toLowerCase();
        const matches = rosterPlayers.filter((p) => p.name.toLowerCase().includes(needle));
        if (matches.length === 0) {
          return {
            status: "data_unavailable",
            answer: `${input.parameters.playerName} is not part of this recorded match.`,
            intent: input.intent,
            evidence: baseEvidence("resolveEntity", {
              playerName: input.parameters.playerName,
              matches: 0,
            }),
          };
        }
        if (matches.length > 1) {
          return {
            status: "clarification_required",
            answer: `Which player do you mean: ${matches.map((m) => m.name).join(" or ")}?`,
            intent: "CLARIFICATION_REQUIRED",
            evidence: baseEvidence("resolveEntity", {
              playerName: input.parameters.playerName,
              candidates: matches.map((m) => m.name),
            }),
          };
        }
      }

      if (input.intent === "TOP_SCORER") {
        const rows = await tx.battingStat.findMany({
          where: { innings_id: { in: inningsIds } },
          orderBy: [{ runs: "desc" }, { balls: "asc" }],
        });
        if (rows.length === 0) {
          return {
            status: "data_unavailable",
            answer: "No batting statistics have been recorded yet.",
            intent: input.intent,
            evidence: baseEvidence("getTopScorers", { players: [] }),
          };
        }
        const maxRuns = rows[0]!.runs;
        const leaders = rows.filter((r) => r.runs === maxRuns);
        const names = leaders.map((l) => playerMap.get(l.player_id)?.name ?? "Batter");
        const answer =
          leaders.length > 1
            ? input.language === "hi"
              ? `${names.join(" और ")} संयुक्त रूप से शीर्ष स्कोरर हैं (${maxRuns} रन प्रत्येक)।`
              : `${names.join(" and ")} are joint top scorers with ${maxRuns} runs each.`
            : input.language === "hi"
              ? `${names[0]} ${maxRuns} रनों (${leaders[0]!.balls} गेंदों) के साथ शीर्ष स्कोरर हैं।`
              : `${names[0]} is the top scorer with ${maxRuns} runs off ${leaders[0]!.balls} balls.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getTopScorers", {
            maxRuns,
            players: leaders.map((l) => ({
              name: playerMap.get(l.player_id)?.name ?? "Batter",
              runs: l.runs,
              balls: l.balls,
            })),
          }),
        };
      }

      if (input.intent === "TOP_WICKET_TAKER") {
        const rows = await tx.bowlingStat.findMany({
          where: { innings_id: { in: inningsIds } },
          orderBy: [{ wickets: "desc" }, { conceded: "asc" }],
        });
        if (rows.length === 0 || rows[0]!.wickets === 0) {
          return {
            status: "answered",
            answer:
              input.language === "hi"
                ? "अभी तक किसी गेंदबाज़ ने विकेट नहीं लिया है।"
                : "No bowler has taken a credited wicket yet.",
            intent: input.intent,
            evidence: baseEvidence("getTopWicketTakers", { bowlers: [] }),
          };
        }
        const maxWickets = rows[0]!.wickets;
        const leaders = rows.filter((r) => r.wickets === maxWickets);
        const names = leaders.map((l) => playerMap.get(l.player_id)?.name ?? "Bowler");
        const wicketUnit = maxWickets === 1 ? "wicket" : "wickets";
        const answer =
          leaders.length > 1
            ? input.language === "hi"
              ? `${names.join(" और ")} संयुक्त रूप से ${maxWickets} विकेटों के साथ शीर्ष पर हैं।`
              : `${names.join(" and ")} share the lead with ${maxWickets} ${wicketUnit} each.`
            : input.language === "hi"
              ? `${names[0]} ${maxWickets} विकेटों (${leaders[0]!.conceded} रन) के साथ शीर्ष गेंदबाज़ हैं।`
              : `${names[0]} leads the bowling with ${maxWickets} ${wicketUnit} for ${leaders[0]!.conceded} runs.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getTopWicketTakers", {
            maxWickets,
            bowlers: leaders.map((l) => ({
              name: playerMap.get(l.player_id)?.name ?? "Bowler",
              wickets: l.wickets,
              conceded: l.conceded,
            })),
          }),
        };
      }

      if (
        input.intent === "CHASE_EQUATION" ||
        input.intent === "REQUIRED_RUN_RATE" ||
        input.intent === "REMAINING_BALLS" ||
        input.intent === "REMAINING_RUNS" ||
        input.intent === "TARGET"
      ) {
        const inn2 = inningsList.find((i) => i.innings_no === 2) ?? null;
        if (!inn2 || inn2.target === null) {
          return {
            status: "answered",
            answer: "The chase has not started yet; the first innings is still in progress.",
            intent: input.intent,
            evidence: baseEvidence("getChaseEquation", { chaseActive: false }),
          };
        }
        const teamName = teamMap.get(inn2.batting_team)?.name ?? "Chasing team";
        const remainingRuns = Math.max(0, inn2.target - inn2.runs);
        const remainingBalls = Math.max(0, 120 - inn2.legal_balls);
        if (remainingRuns === 0) {
          return {
            status: "answered",
            answer: `${teamName} have already reached the target of ${inn2.target}.`,
            intent: input.intent,
            evidence: baseEvidence("getChaseEquation", {
              target: inn2.target,
              runs: inn2.runs,
              remainingRuns: 0,
              remainingBalls,
              requiredRunRate: null,
            }),
          };
        }
        if (remainingBalls === 0 || inn2.wickets >= 10) {
          return {
            status: "answered",
            answer: `${teamName} finished on ${inn2.runs}/${inn2.wickets}, ${remainingRuns} runs short of the ${inn2.target} target.`,
            intent: input.intent,
            evidence: baseEvidence("getChaseEquation", {
              target: inn2.target,
              runs: inn2.runs,
              remainingRuns,
              remainingBalls: 0,
              requiredRunRate: null,
            }),
          };
        }
        const rrr = (remainingRuns * 6) / remainingBalls;
        const rrrText = round2(rrr);
        const answer =
          input.language === "hi"
            ? `${teamName} को जीतने के लिए ${remainingBalls} गेंदों में ${remainingRuns} रनों की जरूरत है (आवश्यक रन रेट ${rrrText})।`
            : `${teamName} need ${remainingRuns} runs from ${remainingBalls} balls, at a required run rate of ${rrrText}.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getChaseEquation", {
            target: inn2.target,
            runs: inn2.runs,
            remainingRuns,
            remainingBalls,
            requiredRunRate: Number(rrrText),
          }),
        };
      }

      if (input.intent === "CURRENT_RUN_RATE" || input.intent === "MATCH_SCORE") {
        if (!activeInnings) {
          return {
            status: "data_unavailable",
            answer: "No innings data is available yet.",
            intent: input.intent,
            evidence: baseEvidence("getMatchScore", {}),
          };
        }
        const teamName = teamMap.get(activeInnings.batting_team)?.name ?? "Batting team";
        const overs = formatOvers(activeInnings.legal_balls);
        const crr =
          activeInnings.legal_balls > 0
            ? round2((activeInnings.runs * 6) / activeInnings.legal_balls)
            : "0.00";
        const snapshot = state.snapshot as {
          strikerId?: string;
          nonStrikerId?: string;
        } | null;
        const isCurrentCycle = cycle.id === state.cycle_id;
        const strikerName =
          isCurrentCycle && snapshot?.strikerId
            ? (rosterPlayers.find((p) => p.id === snapshot.strikerId)?.name ??
              playerMap.get(snapshot.strikerId)?.name ??
              null)
            : null;
        const nonStrikerName =
          isCurrentCycle && snapshot?.nonStrikerId
            ? (rosterPlayers.find((p) => p.id === snapshot.nonStrikerId)?.name ??
              playerMap.get(snapshot.nonStrikerId)?.name ??
              null)
            : null;
        const battersText =
          strikerName && nonStrikerName
            ? input.language === "hi"
              ? ` ${strikerName} और ${nonStrikerName} बल्लेबाज़ी कर रहे हैं।`
              : ` ${strikerName} and ${nonStrikerName} are batting.`
            : "";
        const answer =
          input.intent === "CURRENT_RUN_RATE"
            ? `${teamName} have a current run rate of ${crr} (${activeInnings.runs}/${activeInnings.wickets} in ${overs} overs).`
            : input.language === "hi"
              ? `${teamName} का स्कोर ${overs} ओवर में ${activeInnings.runs}/${activeInnings.wickets} है (रन रेट ${crr})।${battersText}`
              : `${teamName} are ${activeInnings.runs}/${activeInnings.wickets} after ${overs} overs (CRR ${crr}).${battersText}`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getMatchScore", {
            innings: activeInnings.innings_no,
            runs: activeInnings.runs,
            wickets: activeInnings.wickets,
            overs,
            crr: Number(crr),
            striker: strikerName,
            nonStriker: nonStrikerName,
          }),
        };
      }

      if (input.intent === "LIVE_PLAYERS") {
        const snap = state.snapshot as {
          innings?: number;
          strikerId?: string;
          nonStrikerId?: string;
          bowlerId?: string;
        } | null;
        const striker = playerMap.get(snap?.strikerId ?? "")?.name;
        const nonStriker = playerMap.get(snap?.nonStrikerId ?? "")?.name;
        const bowler = playerMap.get(snap?.bowlerId ?? "")?.name;
        if (
          !activeInnings ||
          activeInnings.status === "completed" ||
          cycle.id !== state.cycle_id ||
          snap?.innings !== activeInnings.innings_no ||
          sourceSeq !== currentSeq ||
          !striker ||
          !nonStriker ||
          !bowler
        )
          return {
            status: "data_unavailable",
            intent: input.intent,
            answer: "No live batting pair is available for this innings.",
            evidence: baseEvidence("getLivePlayers", {}),
          };
        const wicketsLeft = 10 - activeInnings.wickets;
        return {
          status: "answered",
          intent: input.intent,
          answer:
            "Innings " +
            activeInnings.innings_no +
            ": " +
            striker +
            " is on strike, " +
            nonStriker +
            " is the non-striker and " +
            bowler +
            " is bowling. Wickets remaining: " +
            wicketsLeft +
            ".",
          evidence: baseEvidence("getLivePlayers", {
            striker,
            nonStriker,
            bowler,
            wicketsLeft,
            innings: activeInnings.innings_no,
          }),
        };
      }
      if (input.intent === "RECENT_DELIVERIES") {
        const rows = await tx.ball.findMany({
          where: {
            cycle_id: cycle.id,
            seq: { lte: BigInt(sourceSeq) },
            ...(input.scope.innings === "ALL" ? {} : { innings: input.scope.innings }),
          },
          orderBy: { seq: "desc" },
          take: 6,
        });
        const deliveries = rows.reverse().map((b) => ({
          seq: toSafeNumber(b.seq, "seq"),
          runs: b.bat_runs + b.extras,
          extra: b.extra_type,
          wicket: !!b.dismissed_id,
        }));
        return {
          status: deliveries.length ? "answered" : "data_unavailable",
          intent: input.intent,
          answer: deliveries.length
            ? deliveries
                .map(
                  (d) =>
                    "#" +
                    d.seq +
                    ": " +
                    d.runs +
                    " run(s)" +
                    (d.extra ? " " + d.extra : "") +
                    (d.wicket ? " wicket" : ""),
                )
                .join(", ")
            : "No deliveries recorded.",
          evidence: baseEvidence("getRecentDeliveries", { deliveries }),
        };
      }
      if (input.intent === "LAST_DELIVERY") {
        const lastBall = await tx.ball.findFirst({
          where: { cycle_id: cycle.id, seq: { lte: BigInt(sourceSeq) } },
          orderBy: { seq: "desc" },
        });
        if (!lastBall) {
          return {
            status: "data_unavailable",
            answer: "No deliveries have been bowled in this cycle yet.",
            intent: input.intent,
            evidence: baseEvidence("getLastDelivery", {}),
          };
        }
        const striker = playerMap.get(lastBall.striker)?.name ?? "Batter";
        const bowler = playerMap.get(lastBall.bowler)?.name ?? "Bowler";
        const total = lastBall.bat_runs + lastBall.extras;
        const answer = lastBall.dismissed_id
          ? `Last delivery (#${toSafeNumber(lastBall.seq, "seq")}): WICKET off ${bowler} to ${striker}, ${total} run(s).`
          : `Last delivery (#${toSafeNumber(lastBall.seq, "seq")}): ${bowler} to ${striker}, ${total} run(s)${lastBall.extra_type ? ` (${lastBall.extra_type})` : ""}.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getLastDelivery", {
            ballSeq: toSafeNumber(lastBall.seq, "seq"),
            totalRuns: total,
            isWicket: Boolean(lastBall.dismissed_id),
          }),
        };
      }

      if (input.intent === "OVER_SUMMARY") {
        const targetInn = activeInnings?.innings_no ?? 1;
        const targetOver =
          input.parameters.overNo ??
          (
            await tx.over.findFirst({
              where: { cycle_id: cycle.id, innings: targetInn, status: "settled" },
              orderBy: { over_no: "desc" },
              select: { over_no: true },
            })
          )?.over_no;
        if (!targetOver)
          return {
            status: "data_unavailable",
            intent: input.intent,
            answer: "No completed over yet.",
            evidence: baseEvidence("getOverSummary", {}),
          };
        const overBalls = await tx.ball.findMany({
          where: {
            cycle_id: cycle.id,
            innings: targetInn,
            over_no: targetOver,
            seq: { lte: BigInt(sourceSeq) },
          },
          orderBy: { seq: "asc" },
        });
        const runs = overBalls.reduce((acc, b) => acc + b.bat_runs + b.extras, 0);
        const wickets = overBalls.filter((b) => b.dismissed_id !== null).length;
        const answer =
          input.language === "hi"
            ? `ओवर ${targetOver} में ${overBalls.length} गेंदों पर ${runs} रन बने और ${wickets} विकेट गिरे।`
            : `Over ${targetOver} (Innings ${targetInn}) produced ${runs} runs and ${wickets} wicket(s) across ${overBalls.length} deliveries.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getOverSummary", {
            innings: targetInn,
            overNo: targetOver,
            deliveries: overBalls.length,
            runs,
            wickets,
          }),
        };
      }

      if (input.intent === "BOUNDARY_COUNT" || input.intent === "EXTRAS_COUNT") {
        const balls = await tx.ball.findMany({
          where: {
            cycle_id: cycle.id,
            ...(input.scope.innings !== "ALL" ? { innings: input.scope.innings } : {}),
            seq: { lte: BigInt(sourceSeq) },
          },
          select: { bat_runs: true, extras: true, extra_type: true },
        });
        const fours = balls.filter((b) => b.bat_runs === 4).length;
        const sixes = balls.filter((b) => b.bat_runs === 6).length;
        const extrasTotal = balls.reduce((acc, b) => acc + b.extras, 0);
        const wides = balls.filter((b) => b.extra_type === "wide").length;
        const noBalls = balls.filter((b) => b.extra_type === "no_ball").length;
        const answer =
          input.intent === "BOUNDARY_COUNT"
            ? `${fours + sixes} boundaries have been hit (${fours} fours and ${sixes} sixes).`
            : `${extrasTotal} extra runs have been conceded (${wides} wides, ${noBalls} no-balls).`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence(
            input.intent === "BOUNDARY_COUNT" ? "getBoundaryCounts" : "getExtras",
            { fours, sixes, extrasTotal, wides, noBalls },
          ),
        };
      }

      if (input.intent === "PARTNERSHIP" || input.intent === "HIGHEST_PARTNERSHIP") {
        const parts = await tx.partnership.findMany({
          where: { innings_id: { in: inningsIds } },
          orderBy:
            input.intent === "HIGHEST_PARTNERSHIP"
              ? [{ runs: "desc" }, { balls: "asc" }]
              : [{ start_seq: "desc" }],
        });
        if (parts.length === 0) {
          return {
            status: "data_unavailable",
            answer: "No partnership statistics are recorded yet.",
            intent: input.intent,
            evidence: baseEvidence("getPartnership", {}),
          };
        }
        const p = parts[0]!;
        const b1 = playerMap.get(p.first_player)?.name ?? "Batter 1";
        const b2 = playerMap.get(p.second_player)?.name ?? "Batter 2";
        const answer =
          input.intent === "HIGHEST_PARTNERSHIP"
            ? `The highest partnership is ${p.runs} runs off ${p.balls} balls between ${b1} and ${b2}.`
            : `The current partnership between ${b1} and ${b2} is ${p.runs} runs off ${p.balls} balls.`;
        return {
          status: "answered",
          answer,
          intent: input.intent,
          evidence: baseEvidence("getPartnership", {
            batters: [b1, b2],
            runs: p.runs,
            balls: p.balls,
          }),
        };
      }

      if (input.intent === "HIGHEST_SCORING_OVER") {
        const topOver = await tx.over.findFirst({
          where: {
            cycle_id: cycle.id,
            ...(input.scope.innings !== "ALL" ? { innings: input.scope.innings } : {}),
          },
          orderBy: [{ runs: "desc" }, { over_no: "asc" }],
        });
        if (!topOver) {
          return {
            status: "data_unavailable",
            answer: "No overs have been recorded yet.",
            intent: input.intent,
            evidence: baseEvidence("getHighestScoringOver", {}),
          };
        }
        return {
          status: "answered",
          answer: `The highest-scoring over is Over ${topOver.over_no} (Innings ${topOver.innings}) with ${topOver.runs} runs.`,
          intent: input.intent,
          evidence: baseEvidence("getHighestScoringOver", {
            innings: topOver.innings,
            overNo: topOver.over_no,
            runs: topOver.runs,
          }),
        };
      }

      if (input.intent === "MATCH_RESULT") {
        const resObj =
          cycle.result && typeof cycle.result === "object"
            ? (cycle.result as { marginText?: string })
            : null;
        const marginText = resObj?.marginText ?? null;
        return {
          status: "answered",
          answer: marginText ?? "This match cycle is still live and has not finished yet.",
          intent: input.intent,
          evidence: baseEvidence("getMatchResult", { resultText: marginText }),
        };
      }

      if (input.intent === "INNINGS_SUMMARY") {
        const inn = activeInnings?.innings_no ?? 1;
        const sum = activeInnings
          ? await tx.inningsSummary.findUnique({ where: { innings_id: activeInnings.id } })
          : null;
        if (sum?.paragraph) {
          return {
            status: "answered",
            answer: sum.paragraph,
            intent: input.intent,
            evidence: baseEvidence("getInningsSummary", { innings: inn, status: sum.status }),
          };
        }
        return {
          status: "answered",
          answer: activeInnings
            ? `${teamMap.get(activeInnings.batting_team)?.name ?? "Batting team"} are ${activeInnings.runs}/${activeInnings.wickets} in ${formatOvers(activeInnings.legal_balls)} overs.`
            : "No innings summary is available yet.",
          intent: input.intent,
          evidence: baseEvidence("getInningsSummary", { innings: inn, status: "live" }),
        };
      }

      return {
        status: "unsupported",
        answer:
          "I can answer questions about this recorded cricket match, including scores, players, overs, and match statistics.",
        intent: "UNSUPPORTED",
        evidence: baseEvidence("refuseUnsupported", { reason: "unhandled_intent" }),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

export async function recordAskHistory(
  prisma: PrismaClient,
  params: {
    userId?: string | null;
    cycleUuid: string;
    asOfSeq: number;
    intent: string;
    evidence: Record<string, unknown>;
  },
): Promise<void> {
  if (!params.userId) return; // Never persist guest queries long-term
  await prisma.askHistory.create({
    data: {
      user_id: params.userId,
      cycle_id: params.cycleUuid,
      as_of_seq: BigInt(params.asOfSeq),
      intent: params.intent,
      evidence: params.evidence as Prisma.InputJsonValue,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
}

export async function listMyAskHistory(
  prisma: PrismaClient,
  params: { matchId: string; userId: string; limit?: number },
) {
  const rows = await prisma.askHistory.findMany({
    where: {
      user_id: params.userId,
      ref_cycle_id: { match_id: params.matchId },
    },
    orderBy: { created_at: "desc" },
    take: Math.min(params.limit ?? 20, 50),
  });
  return rows.map((r) => ({
    id: r.id,
    asOfSeq: toSafeNumber(r.as_of_seq, "as_of_seq"),
    intent: r.intent,
    evidence: r.evidence,
    createdAt: r.created_at.toISOString(),
  }));
}
