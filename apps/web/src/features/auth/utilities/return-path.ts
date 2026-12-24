const AUTH_ROUTES = new Set(["/login", "/signup"]);

/**
 * Validates a returnTo destination to ensure it is a safe, application-local path.
 * Rejects external URLs, protocol-relative URLs, backslashes, and auth routes.
 */
export function sanitizeReturnPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) {
    return fallback;
  }
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (trimmed.includes("\\") || trimmed.includes("@")) {
    return fallback;
  }

  // Reject control characters or embedded schemes
  if (
    Array.from(trimmed).some((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "https://krikbuzz.local");
    if (parsed.origin !== "https://krikbuzz.local") {
      return fallback;
    }
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (AUTH_ROUTES.has(parsed.pathname)) {
      return fallback;
    }
    return normalized;
  } catch {
    return fallback;
  }
}
