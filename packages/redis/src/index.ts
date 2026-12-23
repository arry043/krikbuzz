import Redis, { type RedisOptions } from "ioredis";

export interface RedisClientOptions {
  url: string;
  keyPrefix?: string;
  connectTimeoutMs?: number;
  lazyConnect?: boolean;
}

export interface RedisHealthResult {
  ok: boolean;
  latencyMs: number;
}

/**
 * Creates a BullMQ-compatible ioredis client.
 * Uses lazyConnect so startup never crashes when Redis is temporarily unreachable.
 */
export function createRedisClient(options: RedisClientOptions): Redis {
  const redisOptions: RedisOptions = {
    lazyConnect: options.lazyConnect ?? true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    connectTimeout: options.connectTimeoutMs ?? 2000,
    retryStrategy: (attempt) => Math.min(attempt * 200, 3000),
    ...(options.keyPrefix ? { keyPrefix: options.keyPrefix } : {}),
  };

  const client = new Redis(options.url, redisOptions);
  // Prevent unhandled error event crashes during transient outages.
  client.on("error", () => {});
  return client;
}

export async function pingRedis(client: Redis, timeoutMs = 2000): Promise<RedisHealthResult> {
  const start = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    const pingPromise = (async () => {
      if (client.status === "wait" || client.status === "close" || client.status === "end") {
        await client.connect();
      }
      return client.ping();
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Redis ping timeout")), timeoutMs);
    });

    const response = await Promise.race([pingPromise, timeoutPromise]);
    return { ok: response === "PONG", latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export { Redis };
