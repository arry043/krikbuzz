/**
 * Authoritative editorial tokens mirroring DESIGN.md V2.0
 */
export const EDITORIAL_COLORS = {
  paper: "#FAF9F5",
  sheet: "#FFFFFF",
  ink: "#15231F",
  secondary: "#51605A",
  pitch: "#073C32",
  pitchHover: "#105344",
  onPitch: "#FFFFFF",
  onPitchMuted: "#CDE5D9",
  rule: "#D6DDD6",
  control: "#697B72",
  marker: "#FF9E42",
  amberInk: "#884100",
  live: "#B31E33",
  lamp: "#FF7882",
  link: "#14569C",
  wash: "#E4F1E9",
  alertWash: "#FCE9E9",
  primary: "#073C32",
} as const;

export const EDITORIAL_MOTION_MS = {
  score: 160,
  boundary: 220,
  wicket: 280,
  panel: 180,
} as const;

export const EDITORIAL_RADIUS_PX = {
  square: 0,
  tag: 2,
  control: 6,
  dialog: 12,
  full: 9999,
} as const;

export const EDITORIAL_SPACING_PX = {
  step1: 4,
  step2: 8,
  step3: 12,
  step4: 16,
  step5: 20,
  step6: 24,
  step8: 32,
  step12: 48,
} as const;

export const EDITORIAL_FONTS = {
  display: "Barlow Condensed",
  body: "Source Sans 3",
  hindi: "Noto Sans Devanagari",
} as const;
