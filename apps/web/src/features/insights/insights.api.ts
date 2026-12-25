export interface CycleSummaryItem {
  cycleId: number;
  uuid: string;
  teamA: string;
  teamB: string;
  startSeq: number;
  endSeq: number | null;
  createdAt: string;
}

export interface ReplayAttemptItem {
  seq: number;
  cycleId: number;
  innings: 1 | 2;
  over: number;
  deliveryInOver: number;
  isLegal: boolean;
  batRuns: number;
  extras: number;
  extraType: string | null;
  dismissal: string | null;
  striker: string;
  bowler: string;
  runs: number;
  wickets: number;
  overs: string;
  occurredAt: string;
}

export interface HistoricalSnapshotPayload {
  matchId: string;
  title: string;
  cycleId: number;
  innings: 1 | 2;
  seq: number;
  over: number;
  deliveryInOver: number;
  battingTeam: string;
  bowlingTeam: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  target: number | null;
  score: {
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: string;
    runRate: number | null;
  };
  batting: Array<{
    playerId: string;
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    dismissalText: string | null;
  }>;
  bowling: Array<{
    playerId: string;
    name: string;
    overs: string;
    legalBalls: number;
    runs: number;
    wickets: number;
    economy: number | null;
  }>;
  partnerships: Array<{
    batterA: string;
    batterB: string;
    runs: number;
    balls: number;
    startSeq: number;
    endSeq: number;
    active: boolean;
  }>;
  fallOfWickets: Array<{
    wicketNo: number;
    scoreAtDismissal: number;
    batter: string;
    overs: string;
    seq: number;
    dismissalKind: string;
  }>;
  recentCommentary: Array<{
    ballSeq: number;
    overs: string;
    line: string;
    status: string;
  }>;
  occurredAt: string;
}

export interface MatchInsightsPayload {
  matchId: string;
  cycleId: number;
  innings: 1 | 2;
  lastSeq: number;
  target: number | null;
  analytics: {
    innings: 1 | 2;
    lastSeq: number;
    totalRuns: number;
    totalWickets: number;
    totalLegalBalls: number;
    manhattan: Array<{
      over: number;
      runs: number;
      legalBalls: number;
      attempts: number;
      wickets: number;
      completed: boolean;
      partialLabel: string | null;
      startSeq: number;
      endSeq: number;
    }>;
    worm: Array<{
      seq: number;
      attemptIndex: number;
      legalBalls: number;
      overs: string;
      cumulativeRuns: number;
      wickets: number;
      isWicket: boolean;
      isLegal: boolean;
    }>;
    runRate: Array<{
      seq: number;
      over: number;
      legalBalls: number;
      overs: string;
      currentRunRate: number | null;
      requiredRunRate: number | null;
    }>;
    scoringDistribution: {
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
    };
    wagonWheel: {
      recordedCount: number;
      unknownCount: number;
      shots: Array<{
        seq: number;
        batterName: string;
        batRuns: number;
        angleDeg: number;
        sector: string;
        shotType: string;
        distanceM: number | null;
      }>;
      unrecordedSeqs: number[];
    };
    momentum: Array<{
      seq: number;
      overs: string;
      legalBallsInWindow: number;
      attemptsInWindow: number;
      runsInWindow: number;
      wicketsInWindow: number;
      rollingRunRate: number | null;
      rateDeltaFromPrevious: number | null;
      partial: boolean;
    }>;
    turningPoint: {
      candidateType: string;
      seq: number;
      over: number;
      innings: 1 | 2;
      title: string;
      explanation: string;
      beforeValue: string;
      afterValue: string;
    } | null;
  };
  partnerships: HistoricalSnapshotPayload["partnerships"];
  fallOfWickets: HistoricalSnapshotPayload["fallOfWickets"];
}

export async function fetchMatchCycles(
  matchId: string,
  signal?: AbortSignal,
): Promise<{ cycles: CycleSummaryItem[] }> {
  const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}/cycles`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { cycles: CycleSummaryItem[] };
}

export async function fetchReplayHistory(
  matchId: string,
  opts: { cycleId?: number; innings?: 1 | 2; limit?: number } = {},
  signal?: AbortSignal,
): Promise<{ matchId: string; cycleId: number; attempts: ReplayAttemptItem[] }> {
  const params = new URLSearchParams();
  if (opts.cycleId) params.set("cycleId", String(opts.cycleId));
  if (opts.innings) params.set("innings", String(opts.innings));
  if (opts.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const res = await fetch(
    `/api/matches/${encodeURIComponent(matchId)}/history${qs ? `?${qs}` : ""}`,
    {
      signal,
    },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { matchId: string; cycleId: number; attempts: ReplayAttemptItem[] };
}

export async function fetchHistoricalSnapshot(
  matchId: string,
  cycleId: number,
  seq: number,
  signal?: AbortSignal,
): Promise<HistoricalSnapshotPayload> {
  const qs = new URLSearchParams({ cycleId: String(cycleId), seq: String(seq) });
  const res = await fetch(`/api/matches/${encodeURIComponent(matchId)}/snapshot?${qs.toString()}`, {
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as HistoricalSnapshotPayload;
}

export async function fetchMatchInsights(
  matchId: string,
  opts: { cycleId?: number; innings?: 1 | 2; seq?: number } = {},
  signal?: AbortSignal,
): Promise<MatchInsightsPayload> {
  const params = new URLSearchParams();
  if (opts.cycleId) params.set("cycleId", String(opts.cycleId));
  if (opts.innings) params.set("innings", String(opts.innings));
  if (opts.seq) params.set("seq", String(opts.seq));
  const qs = params.toString();
  const res = await fetch(
    `/api/matches/${encodeURIComponent(matchId)}/insights${qs ? `?${qs}` : ""}`,
    { signal },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as MatchInsightsPayload;
}
