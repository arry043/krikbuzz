export class CircuitBreaker {
  private failures = 0;
  private openedUntil = 0;

  constructor(
    private readonly threshold: number = 3,
    private readonly resetTimeoutMs: number = 15_000,
  ) {}

  isOpen(now: number = Date.now()): boolean {
    if (this.failures < this.threshold) return false;
    if (now >= this.openedUntil) {
      this.failures = Math.max(0, this.threshold - 1);
      return false;
    }
    return true;
  }

  coolDown(now = Date.now()): void {
    this.failures = this.threshold;
    this.openedUntil = now + 60000;
  }
  recordSuccess(): void {
    this.failures = 0;
    this.openedUntil = 0;
  }

  recordFailure(now: number = Date.now()): void {
    this.failures += 1;
    if (this.failures >= this.threshold) {
      this.openedUntil = now + this.resetTimeoutMs;
    }
  }
}

export class ConcurrencyLimiter {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly maxConcurrent: number = 8) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    shouldRetry?: (err: unknown) => boolean;
    baseDelayMs?: number;
  } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 120;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const retryable = options.shouldRetry ? options.shouldRetry(err) : true;
      if (!retryable || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    }
  }

  throw lastError;
}
