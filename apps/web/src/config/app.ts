export const APP_PUBLIC_CONFIG = {
  appName: "Krikbuzz Live",
  tagline: "Every Ball. Every Moment. Live.",
  edition: "The cricket edition",
  phase: process.env.NEXT_PUBLIC_APP_PHASE ?? "PHASE-01",
  environment: process.env.NODE_ENV ?? "development",
  healthEndpoint: "/api/health",
  readinessEndpoint: "/api/health/ready",
} as const;
