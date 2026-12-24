export type PlayingRole = "batter" | "wicketkeeper" | "allrounder" | "bowler";
export type BowlingType = "pace" | "spin" | null;
export type ExtraType = "wide" | "no_ball" | "bye" | "leg_bye" | null;
export type DismissalKind = "bowled" | "caught" | "lbw" | "run_out" | "stumped" | "hit_wicket";

export interface PlayerSkill {
  schemaVersion: 1;
  simulated: true;
  role: PlayingRole;
  battingOrder: number;
  battingAggression: number;
  battingAbility: number;
  bowlingAbility: number;
  bowlingType: BowlingType;
  bowlingEligible: boolean;
  isWicketkeeper: boolean;
  isCaptain: boolean;
}

export interface RosterPlayer {
  id: string;
  name: string;
  skill: PlayerSkill;
}

export interface RosterTeam {
  id: string;
  name: string;
  shortCode: string;
  players: RosterPlayer[];
}

export interface MatchRoster {
  schemaVersion: 1;
  simulated: true;
  oversPerInnings: number;
  playersPerTeam: number;
  initialBattingTeamId: string;
  initialBowlingTeamId: string;
  teams: Record<string, RosterTeam>;
}

export interface ShotFact {
  type?: string;
  direction?: number;
  distance?: number;
}

export interface WicketOutcome {
  kind: DismissalKind;
  dismissedRole: "striker" | "nonStriker";
  fielderName?: string;
}

export interface DeliveryOutcome {
  batRuns: number;
  wideRuns: number;
  noBallPenalty: number;
  byeRuns: number;
  legByeRuns: number;
  isLegal: boolean;
  extraType: ExtraType;
  physicalRuns: number;
  wicket: WicketOutcome | null;
  shot: ShotFact | null;
}

export interface MatchSnapshotState {
  schemaVersion: 1;
  innings: 1 | 2;
  over: number;
  battingTeamId: string;
  bowlingTeamId: string;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  lastBowlerId?: string | null;
  freeHit: boolean;
  target: number | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  legalInOver: number;
  overAttempts: number;
  overRuns?: number;
  overBowlerConceded?: number;
  dismissedPlayerIds?: string[];
  bowlerLegalBalls?: Record<string, number>;
  currentPartnershipStartSeq?: number;
  currentPartnershipRuns?: number;
  currentPartnershipBalls?: number;
  extras?: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
}

export interface DismissalFact {
  kind: DismissalKind;
  batter: string;
  dismissedPlayerId: string;
  creditedBowler: string | null;
  creditedBowlerId: string | null;
  fielders: string[];
}

export interface ScoreFact {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number | null;
}

export interface AppliedDeliveryResult {
  nextState: MatchSnapshotState;
  delivery: {
    innings: 1 | 2;
    over: number;
    ball: number;
    deliveryInOver: number;
    strikerId: string;
    strikerName: string;
    nonStrikerId: string;
    nonStrikerName: string;
    bowlerId: string;
    bowlerName: string;
    runs: number;
    batRuns: number;
    extras: number;
    extraType: ExtraType;
    isLegal: boolean;
    isWicket: boolean;
    dismissal: DismissalFact | null;
    shot: ShotFact | null;
    score: ScoreFact;
  };
  overRunsTotal: number;
  overLegalBalls: number;
  overCompleted: boolean;
  isMaidenOver: boolean;
  inningsCompleted: boolean;
  matchCompleted: boolean;
  matchResult: {
    outcome: "win" | "tie";
    winnerTeamId: string | null;
    winnerName: string | null;
    marginText: string;
  } | null;
}
