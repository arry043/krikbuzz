export type LogLevel = "fatal" | "error" | "warn" | "info" | "debug" | "trace";

const LEVEL_RANK: Record<LogLevel, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};

const REDACTED = "[REDACTED]";

const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /passwd/i,
  /secret/i,
  /token/i,
  /authorization/i,
  /cookie/i,
  /api[-_]?key/i,
  /vapid/i,
  /private[-_]?key/i,
  /database[-_]?url/i,
  /redis[-_]?url/i,
  /connection[-_]?string/i,
  /credential/i,
  /hash/i,
];

const URL_CREDENTIALS_REGEX =
  /((?:postgres(?:ql)?|redis(?:s)?|https?):\/\/)([^:/\s]+):([^@/\s]+)@/gi;
const BEARER_REGEX = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

export function redactString(input: string): string {
  return input
    .replace(URL_CREDENTIALS_REGEX, `$1${REDACTED}:${REDACTED}@`)
    .replace(BEARER_REGEX, `$1${REDACTED}`)
    .replace(JWT_REGEX, REDACTED);
}

export function redactValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return redactString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
      stack: value.stack ? redactString(value.stack) : undefined,
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[CIRCULAR]";
    }
    seen.add(value);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = REDACTED;
      } else {
        out[k] = redactValue(v, seen);
      }
    }
    seen.delete(value);
    return out;
  }

  return String(value);
}

export interface LoggerOptions {
  service: string;
  instanceId?: string;
  env?: string;
  level?: LogLevel;
  sink?: (line: string, level: LogLevel) => void;
}

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  instanceId: string;
  env: string;
  message: string;
  context?: Record<string, unknown>;
}

export interface Logger {
  fatal(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  debug(message: string, context?: Record<string, unknown>): void;
  trace(message: string, context?: Record<string, unknown>): void;
  child(extra: Record<string, unknown>): Logger;
}

function formatPretty(entry: StructuredLogEntry): string {
  const levelLabel = entry.level.toUpperCase().padEnd(5, " ");
  const ctx =
    entry.context && Object.keys(entry.context).length > 0
      ? ` ${JSON.stringify(entry.context)}`
      : "";
  return `${entry.timestamp} ${levelLabel} [${entry.service}:${entry.instanceId}] ${entry.message}${ctx}`;
}

export function createLogger(
  options: LoggerOptions,
  baseContext?: Record<string, unknown>,
): Logger {
  const env = options.env ?? process.env.NODE_ENV ?? "development";
  const instanceId = options.instanceId ?? process.env.INSTANCE_ID ?? options.service;
  const minLevel = options.level ?? (process.env.LOG_LEVEL as LogLevel | undefined) ?? "info";
  const minRank = LEVEL_RANK[minLevel] ?? LEVEL_RANK.info;
  const isProd = env === "production";

  const defaultSink = (line: string, level: LogLevel) => {
    if (LEVEL_RANK[level] >= LEVEL_RANK.error) {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  };

  const sink = options.sink ?? defaultSink;

  const emit = (level: LogLevel, message: string, context?: Record<string, unknown>) => {
    if (LEVEL_RANK[level] < minRank) {
      return;
    }

    const mergedContext =
      baseContext || context ? { ...(baseContext ?? {}), ...(context ?? {}) } : undefined;
    const redactedContext = mergedContext
      ? (redactValue(mergedContext) as Record<string, unknown>)
      : undefined;

    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: options.service,
      instanceId,
      env,
      message: redactString(message),
      ...(redactedContext ? { context: redactedContext } : {}),
    };

    const line = isProd ? JSON.stringify(entry) : formatPretty(entry);
    sink(line, level);
  };

  return {
    fatal: (message, context) => emit("fatal", message, context),
    error: (message, context) => emit("error", message, context),
    warn: (message, context) => emit("warn", message, context),
    info: (message, context) => emit("info", message, context),
    debug: (message, context) => emit("debug", message, context),
    trace: (message, context) => emit("trace", message, context),
    child: (extra) => createLogger(options, { ...(baseContext ?? {}), ...extra }),
  };
}
