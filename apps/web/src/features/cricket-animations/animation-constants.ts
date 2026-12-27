export type CricketEventKind = "SIX" | "FOUR" | "WICKET";

export type AnimationPhase =
  | "IDLE"
  | "OBJECT_ENTER"
  | "OBJECT_ACTION"
  | "OBJECT_IMPACT"
  | "OBJECT_FOLLOW_THROUGH"
  | "OBJECT_FADE_AND_TEXT_ENTER"
  | "TEXT_OVERSHOOT"
  | "TEXT_RECOIL"
  | "TEXT_SETTLE"
  | "TEXT_HOLD"
  | "TEXT_EXIT";

export interface StageDimensions {
  width: number;
  height: number;
  compact: boolean;
}

export const DESKTOP_STAGE_DIMENSIONS: StageDimensions = {
  width: 240,
  height: 112,
  compact: false,
};

export const MOBILE_STAGE_DIMENSIONS: StageDimensions = {
  width: 136,
  height: 68,
  compact: true,
};

export const TYPOGRAPHY_DURATION_MS = 1650;

export const SIX_TIMELINE = {
  batAppearEnd: 120,
  backliftEnd: 360,
  ballEnterStart: 220,
  ballEnterEnd: 520,
  swingStart: 360,
  impactMs: 550,
  impactBurstEnd: 620,
  flightEnd: 1650,
  fadeOutStart: 1450,
  objectEndMs: 1800,
  totalMs: 1450 + TYPOGRAPHY_DURATION_MS, // 3100ms
} as const;

export const FOUR_TIMELINE = {
  batAppearEnd: 120,
  backliftEnd: 300,
  ballEnterStart: 180,
  ballEnterEnd: 450,
  swingStart: 300,
  impactMs: 480,
  impactBurstEnd: 540,
  flightEnd: 1350,
  fadeOutStart: 1250,
  objectEndMs: 1550,
  totalMs: 1250 + TYPOGRAPHY_DURATION_MS, // 2900ms
} as const;

export const WICKET_TIMELINE = {
  stumpsAppearEnd: 150,
  ballEnterStart: 150,
  bounceMs: 480,
  impactMs: 730,
  bailsLaunchEnd: 800,
  centreFallStart: 750,
  leftFallStart: 785,
  rightFallStart: 810,
  stumpsCollapseEnd: 1200,
  ballDeflectEnd: 1350,
  fadeOutStart: 1550,
  objectEndMs: 1950,
  totalMs: 1550 + TYPOGRAPHY_DURATION_MS, // 3200ms
} as const;

export const ANIMATION_DURATIONS_MS: Record<CricketEventKind, number> = {
  SIX: SIX_TIMELINE.totalMs,
  FOUR: FOUR_TIMELINE.totalMs,
  WICKET: WICKET_TIMELINE.totalMs,
};

export const EVENT_FADE_START_MS: Record<CricketEventKind, number> = {
  SIX: SIX_TIMELINE.fadeOutStart,
  FOUR: FOUR_TIMELINE.fadeOutStart,
  WICKET: WICKET_TIMELINE.fadeOutStart,
};

export const BAT_GEOMETRY = {
  pivotXRatio: 0.34,
  pivotYRatio: 0.19,
  sweetSpotRatio: 0.62,
} as const;

export const BALL_COLORS = {
  SIX_FILL: "#F59E32",
  SIX_FILL_DARK: "#D97706",
  SIX_SEAM: "#FFFBEB",
  SIX_TEXT: "#1F1303",
  FOUR_FILL: "#F4FBF7",
  FOUR_FILL_SHADE: "#DCEEE5",
  FOUR_SEAM: "#0D6E59",
  FOUR_TEXT: "#042F28",
  WICKET_FILL: "#FFFFFF",
  WICKET_SEAM: "#073C32",
} as const;

export const TYPOGRAPHY_COLORS: Record<CricketEventKind, string> = {
  SIX: "#FFAD42",
  FOUR: "#FFFFFF",
  WICKET: "#FF626B",
};

export const OVERLAY_Z_INDEX = 45;
