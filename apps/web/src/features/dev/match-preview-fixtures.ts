import type {
  BallChipItem,
  BatterRowProps,
  BowlerRowProps,
  CommentaryItemProps,
} from "@krikbuzz/ui";

export interface PreviewFixtureState {
  fixtureTitle: string;
  battingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number | null;
  target: number | null;
  runsNeeded: number | null;
  ballsRemaining: number | null;
  requiredRunRate: number | null;
  resultText: string | null;
  currentOver: number;
  overBalls: BallChipItem[];
  batters: BatterRowProps[];
  bowler: BowlerRowProps;
  commentary: CommentaryItemProps[];
}

export const INITIAL_MATCH_PREVIEW_FIXTURE: PreviewFixtureState = {
  fixtureTitle: "India vs Australia",
  battingTeam: "India",
  runs: 142,
  wickets: 3,
  legalBalls: 88,
  overs: "14.4",
  runRate: 9.68,
  target: null,
  runsNeeded: null,
  ballsRemaining: null,
  requiredRunRate: null,
  resultText: null,
  currentOver: 15,
  overBalls: [
    { seq: 3117, runs: 0, batRuns: 0, extras: 0, extraType: null, isLegal: true, isWicket: false },
    { seq: 3118, runs: 1, batRuns: 1, extras: 0, extraType: null, isLegal: true, isWicket: false },
    {
      seq: 3119,
      runs: 1,
      batRuns: 0,
      extras: 1,
      extraType: "wide",
      isLegal: false,
      isWicket: false,
    },
    { seq: 3120, runs: 2, batRuns: 2, extras: 0, extraType: null, isLegal: true, isWicket: false },
    { seq: 3121, runs: 4, batRuns: 4, extras: 0, extraType: null, isLegal: true, isWicket: false },
  ],
  batters: [
    {
      name: "Virat Kohli",
      runs: 64,
      balls: 39,
      fours: 7,
      sixes: 2,
      strikeRate: 164.1,
      onStrike: true,
    },
    {
      name: "Rohit Sharma",
      runs: 41,
      balls: 28,
      fours: 4,
      sixes: 1,
      strikeRate: 146.43,
      onStrike: false,
    },
  ],
  bowler: {
    name: "Mitchell Starc",
    overs: "2.4",
    maidens: 0,
    runs: 28,
    wickets: 1,
    economy: 10.5,
    isCurrent: true,
  },
  commentary: [
    {
      ballSeq: 3121,
      oversLabel: "14.4",
      ball: {
        seq: 3121,
        runs: 4,
        batRuns: 4,
        extras: 0,
        extraType: null,
        isLegal: true,
        isWicket: false,
      },
      line: "Kohli drives Starc crisply through extra cover for four.",
      aiStatus: "ready",
      isLatest: true,
    },
    {
      ballSeq: 3120,
      oversLabel: "14.3",
      ball: {
        seq: 3120,
        runs: 2,
        batRuns: 2,
        extras: 0,
        extraType: null,
        isLegal: true,
        isWicket: false,
      },
      line: "Sharma clips a full delivery into deep mid-wicket for two runs.",
      aiStatus: "ready",
    },
    {
      ballSeq: 3119,
      oversLabel: "14.2",
      ball: {
        seq: 3119,
        runs: 1,
        batRuns: 0,
        extras: 1,
        extraType: "wide",
        isLegal: false,
        isWicket: false,
      },
      line: "Wide down leg side by Starc; one extra run added.",
      aiStatus: "pending",
    },
  ],
};

export const LONG_NAMES_FIXTURE: PreviewFixtureState = {
  ...INITIAL_MATCH_PREVIEW_FIXTURE,
  fixtureTitle: "India vs Australia · Illustrative Long Names Stress Fixture",
  batters: [
    {
      name: "ThiruvananthapuramVenkatasubramanian SuryakumarYadav",
      runs: 64,
      balls: 39,
      fours: 7,
      sixes: 2,
      strikeRate: 164.1,
      onStrike: true,
    },
    {
      name: "Chidambaram Subramanyam Ravichandran Ashwin-Patel",
      runs: 41,
      balls: 28,
      fours: 4,
      sixes: 1,
      strikeRate: 146.43,
      onStrike: false,
    },
  ],
  bowler: {
    name: "Alexander James Bartholomew Richardson-Starc",
    overs: "2.4",
    maidens: 0,
    runs: 28,
    wickets: 1,
    economy: 10.5,
    isCurrent: true,
  },
};

export const HINDI_COMMENTARY_LINES: CommentaryItemProps[] = [
  {
    ballSeq: 3121,
    oversLabel: "14.4",
    ball: {
      seq: 3121,
      runs: 4,
      batRuns: 4,
      extras: 0,
      extraType: null,
      isLegal: true,
      isWicket: false,
    },
    line: "कोहली ने स्टार्क की गेंद को एक्स्ट्रा कवर के ऊपर से शानदार चौके के लिए भेजा।",
    aiStatus: "ready",
    isLatest: true,
  },
  {
    ballSeq: 3120,
    oversLabel: "14.3",
    ball: {
      seq: 3120,
      runs: 2,
      batRuns: 2,
      extras: 0,
      extraType: null,
      isLegal: true,
      isWicket: false,
    },
    line: "रोहित शर्मा ने मिड-विकेट की ओर खेलकर तेज़ी से दो रन पूरे किए।",
    aiStatus: "ready",
  },
];

export const PREVIEW_LEADERBOARD = [
  { rank: 1, name: "Aarav Mehta", points: 43, exact: 4, streak: 3, delta: 1 },
  { rank: 2, name: "Priya Nair", points: 36, exact: 3, streak: 1, delta: -1 },
  { rank: 3, name: "Arif Ansari", points: 30, exact: 3, streak: 2, isCurrentUser: true },
  { rank: 4, name: "Karan Gill", points: 19, exact: 1, streak: 0 },
];
