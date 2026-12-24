import type { MatchRoster, RosterPlayer } from "../../src/domain/types";

function makePlayer(
  id: string,
  name: string,
  order: number,
  bowlingType: "pace" | "spin" | null,
  role: "batter" | "wicketkeeper" | "allrounder" | "bowler",
): RosterPlayer {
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
      bowlingAbility: bowlingType ? 0.85 : 0.1,
      bowlingType,
      bowlingEligible: bowlingType !== null,
      isWicketkeeper: role === "wicketkeeper",
      isCaptain: order === 1,
    },
  };
}

export const TEST_INDIA_ID = "10000000-0000-4000-8000-000000000001";
export const TEST_AUSTRALIA_ID = "10000000-0000-4000-8000-000000000002";

export const TEST_ROSTER: MatchRoster = {
  schemaVersion: 1,
  simulated: true,
  oversPerInnings: 20,
  playersPerTeam: 11,
  initialBattingTeamId: TEST_INDIA_ID,
  initialBowlingTeamId: TEST_AUSTRALIA_ID,
  teams: {
    [TEST_INDIA_ID]: {
      id: TEST_INDIA_ID,
      name: "India",
      shortCode: "IND",
      players: [
        makePlayer("ind-1", "Rohit Sharma", 1, null, "batter"),
        makePlayer("ind-2", "Yashasvi Jaiswal", 2, null, "batter"),
        makePlayer("ind-3", "Virat Kohli", 3, null, "batter"),
        makePlayer("ind-4", "Suryakumar Yadav", 4, null, "batter"),
        makePlayer("ind-5", "Rishabh Pant", 5, null, "wicketkeeper"),
        makePlayer("ind-6", "Hardik Pandya", 6, "pace", "allrounder"),
        makePlayer("ind-7", "Ravindra Jadeja", 7, "spin", "allrounder"),
        makePlayer("ind-8", "Axar Patel", 8, "spin", "allrounder"),
        makePlayer("ind-9", "Kuldeep Yadav", 9, "spin", "bowler"),
        makePlayer("ind-10", "Jasprit Bumrah", 10, "pace", "bowler"),
        makePlayer("ind-11", "Arshdeep Singh", 11, "pace", "bowler"),
      ],
    },
    [TEST_AUSTRALIA_ID]: {
      id: TEST_AUSTRALIA_ID,
      name: "Australia",
      shortCode: "AUS",
      players: [
        makePlayer("aus-1", "Travis Head", 1, "spin", "batter"),
        makePlayer("aus-2", "Mitchell Marsh", 2, "pace", "allrounder"),
        makePlayer("aus-3", "Glenn Maxwell", 3, "spin", "allrounder"),
        makePlayer("aus-4", "Marcus Stoinis", 4, "pace", "allrounder"),
        makePlayer("aus-5", "Tim David", 5, null, "batter"),
        makePlayer("aus-6", "Josh Inglis", 6, null, "wicketkeeper"),
        makePlayer("aus-7", "Pat Cummins", 7, "pace", "bowler"),
        makePlayer("aus-8", "Mitchell Starc", 8, "pace", "bowler"),
        makePlayer("aus-9", "Adam Zampa", 9, "spin", "bowler"),
        makePlayer("aus-10", "Josh Hazlewood", 10, "pace", "bowler"),
        makePlayer("aus-11", "Nathan Ellis", 11, "pace", "bowler"),
      ],
    },
  },
};
