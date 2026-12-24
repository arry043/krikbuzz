export const IS_PUBLIC_KEY = "isPublic";
export const ROLES_KEY = "roles";

export const REFRESH_COOKIE_NAME = "kb_refresh_token";
export const REFRESH_COOKIE_PATH = "/api/auth";
export const SESSION_HINT_COOKIE_NAME = "kb_has_session";
export const SESSION_HINT_COOKIE_PATH = "/";

export const JWT_ISSUER = "krikbuzz-live";
export const JWT_AUDIENCE = "krikbuzz-api";
export const JWT_ALGORITHM = "HS256" as const;

export const DEFAULT_ACCESS_EXPIRES_IN = "15m";
export const DEFAULT_REFRESH_EXPIRES_IN = "7d";
export const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
