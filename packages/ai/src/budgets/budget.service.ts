export interface AiBudgetLimits {
  dailyRequestLimit: number;
  dailyInputTokenLimit: number;
  dailyOutputTokenLimit: number;
}

export interface AiBudgetSnapshot {
  date: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  limits: AiBudgetLimits;
  exhausted: boolean;
}

export interface BudgetRedisClient {
  incrby(key: string, value: number): Promise<number>;
  decrby(key: string, value: number): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  mget(...keys: string[]): Promise<Array<string | null>>;
}

export class AiBudgetExceededError extends Error {
  readonly code = "AI_BUDGET_EXHAUSTED";

  constructor(message = "Daily AI usage budget has been exhausted.") {
    super(message);
    this.name = "AiBudgetExceededError";
  }
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export class AiBudgetService {
  private readonly limits: AiBudgetLimits;

  constructor(
    private readonly redis: BudgetRedisClient | null = null,
    limits?: Partial<AiBudgetLimits>,
  ) {
    this.limits = {
      dailyRequestLimit:
        limits?.dailyRequestLimit ?? Number(process.env.AI_DAILY_REQUEST_LIMIT || 25000),
      dailyInputTokenLimit:
        limits?.dailyInputTokenLimit ?? Number(process.env.AI_DAILY_INPUT_TOKEN_LIMIT || 12000000),
      dailyOutputTokenLimit:
        limits?.dailyOutputTokenLimit ?? Number(process.env.AI_DAILY_OUTPUT_TOKEN_LIMIT || 2000000),
    };
  }

  private keys(dateKey: string) {
    return {
      req: `ai:budget:${dateKey}:requests`,
      inTok: `ai:budget:${dateKey}:input_tokens`,
      outTok: `ai:budget:${dateKey}:output_tokens`,
    };
  }

  async reserve(estimatedInputTokens = 250, estimatedOutputTokens = 50): Promise<string> {
    const dateKey = getUtcDateKey();
    if (!this.redis) return dateKey;

    const k = this.keys(dateKey);
    const [reqCount, inCount, outCount] = await Promise.all([
      this.redis.incrby(k.req, 1),
      this.redis.incrby(k.inTok, estimatedInputTokens),
      this.redis.incrby(k.outTok, estimatedOutputTokens),
    ]);

    await Promise.all([
      this.redis.expire(k.req, 172_800),
      this.redis.expire(k.inTok, 172_800),
      this.redis.expire(k.outTok, 172_800),
    ]).catch(() => {});

    if (
      reqCount > this.limits.dailyRequestLimit ||
      inCount > this.limits.dailyInputTokenLimit ||
      outCount > this.limits.dailyOutputTokenLimit
    ) {
      await Promise.all([
        this.redis.decrby(k.req, 1),
        this.redis.decrby(k.inTok, estimatedInputTokens),
        this.redis.decrby(k.outTok, estimatedOutputTokens),
      ]).catch(() => {});
      throw new AiBudgetExceededError();
    }

    return dateKey;
  }

  async reconcile(
    dateKey: string,
    estimatedInputTokens: number,
    estimatedOutputTokens: number,
    actualInputTokens: number,
    actualOutputTokens: number,
  ): Promise<void> {
    if (!this.redis) return;
    const k = this.keys(dateKey);
    const inDelta = actualInputTokens - estimatedInputTokens;
    const outDelta = actualOutputTokens - estimatedOutputTokens;
    await Promise.all([
      inDelta !== 0 ? this.redis.incrby(k.inTok, inDelta) : Promise.resolve(0),
      outDelta !== 0 ? this.redis.incrby(k.outTok, outDelta) : Promise.resolve(0),
    ]).catch(() => {});
  }

  async getSnapshot(date: Date = new Date()): Promise<AiBudgetSnapshot> {
    const dateKey = getUtcDateKey(date);
    if (!this.redis) {
      return {
        date: dateKey,
        requests: 0,
        inputTokens: 0,
        outputTokens: 0,
        limits: this.limits,
        exhausted: false,
      };
    }
    const k = this.keys(dateKey);
    const [r, i, o] = await this.redis.mget(k.req, k.inTok, k.outTok);
    const requests = Number(r || 0);
    const inputTokens = Number(i || 0);
    const outputTokens = Number(o || 0);
    return {
      date: dateKey,
      requests,
      inputTokens,
      outputTokens,
      limits: this.limits,
      exhausted:
        requests >= this.limits.dailyRequestLimit ||
        inputTokens >= this.limits.dailyInputTokenLimit ||
        outputTokens >= this.limits.dailyOutputTokenLimit,
    };
  }
}
