export * from "./common/primitives";
export * from "./errors/error-codes";
export * from "./errors/error-response";
export * from "./health/health";
export * from "./auth/auth.contracts";
export * from "./cricket/score";
export * from "./cricket/ball";
export * from "./cricket/scorecard";
export * from "./matches/matches.contracts";
export * from "./predictions/predictions.contracts";
export * from "./leaderboard/leaderboard.contracts";
export * from "./chat/chat.contracts";
export * from "./ask/ask.contracts";
export * from "./commentary/commentary.contracts";
export * from "./notifications/notifications.contracts";
export * from "./admin/admin.contracts";
export * from "./websocket/events";
export * from "./websocket/protocol";

export const APP_CONSTANTS = {
  APP_NAME: "Krikbuzz Live",
  TAGLINE: "Every Ball. Every Moment. Live.",
  CURRENT_PHASE: "PHASE-01",
  DEFAULT_REQUEST_ID_HEADER: "x-request-id",
  HEALTH_PATH: "/api/health",
  READINESS_PATH: "/api/health/ready",
  WS_PATH: "/ws",
} as const;
