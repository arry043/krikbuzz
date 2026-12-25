export type PredictionBucketWire = "0-5" | "6-10" | "11+";

export type PredictionOutcomeKind = "exact" | "close" | "miss";

export interface PredictionScoreResult {
  actualBucket: PredictionBucketWire;
  points: 0 | 3 | 10;
  outcome: PredictionOutcomeKind;
}

const BUCKET_INDEX: Record<PredictionBucketWire, number> = {
  "0-5": 0,
  "6-10": 1,
  "11+": 2,
};

export function classifyOverBucket(overRuns: number): PredictionBucketWire {
  if (!Number.isInteger(overRuns) || overRuns < 0) {
    throw new RangeError(`Over runs must be a non-negative integer, got ${overRuns}`);
  }
  if (overRuns <= 5) return "0-5";
  if (overRuns <= 10) return "6-10";
  return "11+";
}

export function scorePrediction(
  picked: PredictionBucketWire,
  overRuns: number,
): PredictionScoreResult {
  const actualBucket = classifyOverBucket(overRuns);
  const diff = Math.abs(BUCKET_INDEX[picked] - BUCKET_INDEX[actualBucket]);
  if (diff === 0) {
    return { actualBucket, points: 10, outcome: "exact" };
  }
  if (diff === 1) {
    return { actualBucket, points: 3, outcome: "close" };
  }
  return { actualBucket, points: 0, outcome: "miss" };
}

export function computeAccuracyPercent(exact: number, settled: number): number | null {
  if (settled <= 0) return null;
  return Math.round(((exact / settled) * 100 + Number.EPSILON) * 10) / 10;
}

export interface AchievementDefinition {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
}

export function evaluateAchievements(stats: {
  totalSubmitted: number;
  totalExact: number;
  longestStreak: number;
  totalPoints: number;
}): AchievementDefinition[] {
  return [
    {
      id: "first_pick",
      name: "First Pick",
      description: "Submit your first over prediction.",
      earned: stats.totalSubmitted >= 1,
      progress: Math.min(1, stats.totalSubmitted),
      target: 1,
    },
    {
      id: "first_hit",
      name: "First Hit",
      description: "Land your first exact over prediction (+10 pts).",
      earned: stats.totalExact >= 1,
      progress: Math.min(1, stats.totalExact),
      target: 1,
    },
    {
      id: "three_in_a_row",
      name: "Three in a Row",
      description: "Achieve 3 consecutive exact predictions.",
      earned: stats.longestStreak >= 3,
      progress: Math.min(3, stats.longestStreak),
      target: 3,
    },
    {
      id: "five_in_a_row",
      name: "Five in a Row",
      description: "Achieve 5 consecutive exact predictions.",
      earned: stats.longestStreak >= 5,
      progress: Math.min(5, stats.longestStreak),
      target: 5,
    },
    {
      id: "century_club",
      name: "Century Club",
      description: "Score 100 cumulative prediction points.",
      earned: stats.totalPoints >= 100,
      progress: Math.min(100, stats.totalPoints),
      target: 100,
    },
    {
      id: "perfect_ten",
      name: "Perfect Ten",
      description: "Record 10 exact predictions.",
      earned: stats.totalExact >= 10,
      progress: Math.min(10, stats.totalExact),
      target: 10,
    },
  ];
}
