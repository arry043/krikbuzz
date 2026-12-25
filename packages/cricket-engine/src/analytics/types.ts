import type { ShotFact } from "../domain/types";

export interface DeliveryAnalyticsInput {
  seq: number;
  cycleId: number;
  innings: 1 | 2;
  overNo: number;
  deliveryInOver: number;
  strikerId: string;
  strikerName: string;
  bowlerId: string;
  bowlerName: string;
  batRuns: number;
  extras: number;
  extraType: string | null;
  isLegal: boolean;
  dismissalKind: string | null;
  dismissedName: string | null;
  shot: ShotFact | null;
  totalRunsAfter: number;
  wicketsAfter: number;
  legalBallsAfter: number;
}

export interface ManhattanOver {
  over: number;
  runs: number;
  legalBalls: number;
  attempts: number;
  wickets: number;
  completed: boolean;
  partialLabel: string | null;
  startSeq: number;
  endSeq: number;
}

export interface WormPoint {
  seq: number;
  attemptIndex: number;
  legalBalls: number;
  overs: string;
  cumulativeRuns: number;
  wickets: number;
  isWicket: boolean;
  isLegal: boolean;
}

export interface RunRatePoint {
  seq: number;
  over: number;
  legalBalls: number;
  overs: string;
  currentRunRate: number | null;
  requiredRunRate: number | null;
}

export interface ScoringDistribution {
  batterRuns: {
    dots: number;
    ones: number;
    twos: number;
    threes: number;
    fours: number;
    sixes: number;
    other: number;
    totalBatRuns: number;
  };
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    totalExtras: number;
  };
  totalInningsRuns: number;
  totalLegalBalls: number;
  totalAttempts: number;
}

export interface WagonWheelShot {
  seq: number;
  batterName: string;
  batRuns: number;
  angleDeg: number;
  sector: string;
  shotType: string;
  distanceM: number | null;
}

export interface WagonWheelSummary {
  recordedCount: number;
  unknownCount: number;
  shots: WagonWheelShot[];
  unrecordedSeqs: number[];
}

export interface RollingMomentumPoint {
  seq: number;
  overs: string;
  legalBallsInWindow: number;
  attemptsInWindow: number;
  runsInWindow: number;
  wicketsInWindow: number;
  rollingRunRate: number | null;
  rateDeltaFromPrevious: number | null;
  partial: boolean;
}

export interface TurningPointEvidence {
  candidateType: "scoring_surge" | "high_scoring_over" | "wicket_breakthrough";
  seq: number;
  over: number;
  innings: 1 | 2;
  title: string;
  explanation: string;
  beforeValue: string;
  afterValue: string;
}

export interface InningsAnalyticsResult {
  innings: 1 | 2;
  lastSeq: number;
  totalRuns: number;
  totalWickets: number;
  totalLegalBalls: number;
  manhattan: ManhattanOver[];
  worm: WormPoint[];
  runRate: RunRatePoint[];
  scoringDistribution: ScoringDistribution;
  wagonWheel: WagonWheelSummary;
  momentum: RollingMomentumPoint[];
  turningPoint: TurningPointEvidence | null;
}
