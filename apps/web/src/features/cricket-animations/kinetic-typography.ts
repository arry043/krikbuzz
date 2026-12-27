import {
  TYPOGRAPHY_DURATION_MS,
  type AnimationPhase,
  type CricketEventKind,
} from "./animation-constants";
import { clamp } from "./animation-geometry";
import { easeInOutCubic, easeOutCubic, lerp } from "./animation-physics";
import type { TypographyFrameState } from "./animation-types";

interface KeyframeSegment {
  startMs: number;
  endMs: number;
  scaleStart: number;
  scaleEnd: number;
  opacityStart: number;
  opacityEnd: number;
  scaleCurve: "out" | "inOut";
  opacityCurve: "out" | "inOut";
  phase: AnimationPhase;
}

const KEYFRAME_SEGMENTS: KeyframeSegment[] = [
  {
    startMs: 0,
    endMs: 60,
    scaleStart: 0,
    scaleEnd: 0.2,
    opacityStart: 0,
    opacityEnd: 0.25,
    scaleCurve: "inOut",
    opacityCurve: "out",
    phase: "OBJECT_FADE_AND_TEXT_ENTER",
  },
  {
    startMs: 60,
    endMs: 130,
    scaleStart: 0.2,
    scaleEnd: 0.65,
    opacityStart: 0.25,
    opacityEnd: 0.72,
    scaleCurve: "out",
    opacityCurve: "out",
    phase: "OBJECT_FADE_AND_TEXT_ENTER",
  },
  {
    startMs: 130,
    endMs: 200,
    scaleStart: 0.65,
    scaleEnd: 1.03,
    opacityStart: 0.72,
    opacityEnd: 1.0,
    scaleCurve: "out",
    opacityCurve: "out",
    phase: "TEXT_OVERSHOOT",
  },
  {
    startMs: 200,
    endMs: 250,
    scaleStart: 1.03,
    scaleEnd: 1.1,
    opacityStart: 1.0,
    opacityEnd: 1.0,
    scaleCurve: "out",
    opacityCurve: "inOut",
    phase: "TEXT_OVERSHOOT",
  },
  {
    startMs: 250,
    endMs: 340,
    scaleStart: 1.1,
    scaleEnd: 0.97,
    opacityStart: 1.0,
    opacityEnd: 1.0,
    scaleCurve: "inOut",
    opacityCurve: "inOut",
    phase: "TEXT_RECOIL",
  },
  {
    startMs: 340,
    endMs: 420,
    scaleStart: 0.97,
    scaleEnd: 1.015,
    opacityStart: 1.0,
    opacityEnd: 1.0,
    scaleCurve: "inOut",
    opacityCurve: "inOut",
    phase: "TEXT_SETTLE",
  },
  {
    startMs: 420,
    endMs: 500,
    scaleStart: 1.015,
    scaleEnd: 1.0,
    opacityStart: 1.0,
    opacityEnd: 1.0,
    scaleCurve: "out",
    opacityCurve: "inOut",
    phase: "TEXT_SETTLE",
  },
  {
    startMs: 500,
    endMs: 1200,
    scaleStart: 1.0,
    scaleEnd: 1.0,
    opacityStart: 1.0,
    opacityEnd: 1.0,
    scaleCurve: "inOut",
    opacityCurve: "inOut",
    phase: "TEXT_HOLD",
  },
  {
    startMs: 1200,
    endMs: 1350,
    scaleStart: 1.0,
    scaleEnd: 1.015,
    opacityStart: 1.0,
    opacityEnd: 0.85,
    scaleCurve: "inOut",
    opacityCurve: "inOut",
    phase: "TEXT_EXIT",
  },
  {
    startMs: 1350,
    endMs: 1500,
    scaleStart: 1.015,
    scaleEnd: 1.035,
    opacityStart: 0.85,
    opacityEnd: 0.4,
    scaleCurve: "inOut",
    opacityCurve: "inOut",
    phase: "TEXT_EXIT",
  },
  {
    startMs: 1500,
    endMs: 1650,
    scaleStart: 1.035,
    scaleEnd: 1.05,
    opacityStart: 0.4,
    opacityEnd: 0.0,
    scaleCurve: "out",
    opacityCurve: "inOut",
    phase: "TEXT_EXIT",
  },
];

function applyCurve(t: number, curve: "out" | "inOut"): number {
  return curve === "out" ? easeOutCubic(t) : easeInOutCubic(t);
}

/**
 * Evaluates the kinetic typography scale, opacity, and phase at `relativeMs`
 * where `T=0ms` is the exact start of the cricket object fade-out.
 */
export function evaluateKineticTypography(
  kind: CricketEventKind,
  relativeMs: number,
  reducedMotion = false,
): TypographyFrameState & { phase: AnimationPhase } {
  if (relativeMs < 0 || relativeMs >= TYPOGRAPHY_DURATION_MS) {
    return {
      visible: false,
      text: kind,
      scale: 0,
      opacity: 0,
      relativeMs,
      phase: "IDLE",
    };
  }

  if (reducedMotion) {
    let opacity = 1;
    let phase: AnimationPhase = "TEXT_HOLD";
    if (relativeMs < 220) {
      opacity = easeOutCubic(relativeMs / 220);
      phase = "OBJECT_FADE_AND_TEXT_ENTER";
    } else if (relativeMs >= 1200) {
      opacity = 1 - easeInOutCubic((relativeMs - 1200) / (TYPOGRAPHY_DURATION_MS - 1200));
      phase = "TEXT_EXIT";
    }
    return {
      visible: opacity > 0.005,
      text: kind,
      scale: 1,
      opacity: clamp(opacity, 0, 1),
      relativeMs,
      phase,
    };
  }

  for (const seg of KEYFRAME_SEGMENTS) {
    if (relativeMs <= seg.endMs) {
      const span = seg.endMs - seg.startMs;
      const rawT = span > 0 ? clamp((relativeMs - seg.startMs) / span, 0, 1) : 1;
      const scale = lerp(seg.scaleStart, seg.scaleEnd, applyCurve(rawT, seg.scaleCurve));
      const opacity = lerp(seg.opacityStart, seg.opacityEnd, applyCurve(rawT, seg.opacityCurve));
      return {
        visible: opacity > 0.005 || relativeMs === 0,
        text: kind,
        scale,
        opacity: clamp(opacity, 0, 1),
        relativeMs,
        phase: seg.phase,
      };
    }
  }

  return {
    visible: false,
    text: kind,
    scale: 1.05,
    opacity: 0,
    relativeMs,
    phase: "IDLE",
  };
}

/**
 * Computes responsive font size in px from measured stage dimensions,
 * reserving room for the 1.10x overshoot without clipping.
 */
export function computeTypographyFontSize(
  kind: CricketEventKind,
  stageWidth: number,
  stageHeight: number,
): number {
  const safeW = Math.max(100, stageWidth);
  const safeH = Math.max(52, stageHeight);

  switch (kind) {
    case "SIX":
      return Math.round(Math.min(safeH * 0.86, safeW * 0.42));
    case "FOUR":
      return Math.round(Math.min(safeH * 0.8, safeW * 0.36));
    case "WICKET":
      return Math.round(Math.min(safeH * 0.72, safeW * 0.275));
  }
}
