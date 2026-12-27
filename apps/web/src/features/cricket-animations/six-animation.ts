import { SIX_TIMELINE, type AnimationPhase, type StageDimensions } from "./animation-constants";
import {
  clamp,
  getBatPivotInStage,
  getBatSweetSpotAtAngle,
  stageToViewportPoint,
  type ViewportBounds,
  type ViewportRect,
} from "./animation-geometry";
import {
  computeViewportExitProjectile,
  easeInOutCubic,
  easeOutCubic,
  evaluateProjectile,
  lerp,
} from "./animation-physics";
import type { CricketAnimationFrame } from "./animation-types";
import { evaluateKineticTypography } from "./kinetic-typography";

const START_ANGLE = -14;
const BACKLIFT_ANGLE = 46;
const IMPACT_ANGLE = -28;
const FOLLOW_THROUGH_ANGLE = -104;

export function evaluateSixFrame(
  elapsedMs: number,
  stage: StageDimensions,
  stageRect: ViewportRect,
  viewport: ViewportBounds,
  reducedMotion = false,
): CricketAnimationFrame {
  const t = clamp(elapsedMs, 0, SIX_TIMELINE.totalMs);
  const pivot = getBatPivotInStage(stage);
  const typography = evaluateKineticTypography("SIX", t - SIX_TIMELINE.fadeOutStart, reducedMotion);

  // Reduced motion: skip bat/ball sweep and present restrained static label fade
  if (reducedMotion) {
    return {
      kind: "SIX",
      phase: typography.phase,
      elapsedMs: t,
      durationMs: SIX_TIMELINE.totalMs,
      done: t >= SIX_TIMELINE.totalMs,
      stage,
      bat: { visible: false, opacity: 0, angleDeg: 0, pivot, scale: 1 },
      ball: {
        visible: false,
        inOverlay: false,
        position: { x: 0, y: 0 },
        rotationDeg: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 0,
        shadowOpacity: 0,
        shadowY: 0,
        shadowScale: 1,
      },
      impact: { visible: false, position: { x: 0, y: 0 }, progress: 0, opacity: 0, radius: 0 },
      wicket: {
        visible: false,
        opacity: 0,
        leftStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
        centreStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
        rightStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
        leftBail: { offsetX: 0, offsetY: 0, angleDeg: 0, opacity: 0 },
        rightBail: { offsetX: 0, offsetY: 0, angleDeg: 0, opacity: 0 },
      },
      typography: {
        visible: typography.visible,
        text: "SIX",
        scale: typography.scale,
        opacity: typography.opacity,
        relativeMs: typography.relativeMs,
      },
    };
  }

  // 1. Bat kinematics (pivot at handle grip)
  let batAngle = START_ANGLE;
  let batOpacity = t < SIX_TIMELINE.objectEndMs ? 1 : 0;
  let batScale = 1;

  if (t <= SIX_TIMELINE.batAppearEnd) {
    const p = easeOutCubic(t / SIX_TIMELINE.batAppearEnd);
    batOpacity = p;
    batScale = lerp(0.92, 1, p);
    batAngle = lerp(-4, START_ANGLE, p);
  } else if (t <= SIX_TIMELINE.backliftEnd) {
    const p = easeInOutCubic(
      (t - SIX_TIMELINE.batAppearEnd) / (SIX_TIMELINE.backliftEnd - SIX_TIMELINE.batAppearEnd),
    );
    batAngle = lerp(START_ANGLE, BACKLIFT_ANGLE, p);
  } else if (t <= SIX_TIMELINE.impactMs) {
    const p = easeInOutCubic(
      (t - SIX_TIMELINE.swingStart) / (SIX_TIMELINE.impactMs - SIX_TIMELINE.swingStart),
    );
    batAngle = lerp(BACKLIFT_ANGLE, IMPACT_ANGLE, p);
  } else if (t <= SIX_TIMELINE.objectEndMs) {
    const p = easeOutCubic(
      (t - SIX_TIMELINE.impactMs) / (SIX_TIMELINE.objectEndMs - SIX_TIMELINE.impactMs),
    );
    batAngle = lerp(IMPACT_ANGLE, FOLLOW_THROUGH_ANGLE, p);
    if (t >= SIX_TIMELINE.fadeOutStart) {
      batOpacity =
        1 -
        (t - SIX_TIMELINE.fadeOutStart) / (SIX_TIMELINE.objectEndMs - SIX_TIMELINE.fadeOutStart);
    }
  }

  // 2. Exact sweet-spot collision point at impactMs
  const impactStagePoint = getBatSweetSpotAtAngle(stage, IMPACT_ANGLE);
  const impactViewportPoint = stageToViewportPoint(impactStagePoint, stage, stageRect);

  // 3. Ball incoming & outgoing flight
  const ballEntryStart = {
    x: stage.width + 24,
    y: Math.max(14, impactStagePoint.y - stage.height * 0.16),
  };

  let ballVisible = false;
  let inOverlay = false;
  let ballPos = { ...ballEntryStart };
  let ballRotation = 0;
  let scaleX = 1;
  let scaleY = 1;
  let ballOpacity = 1;

  if (t >= SIX_TIMELINE.ballEnterStart && t < SIX_TIMELINE.impactMs) {
    ballVisible = true;
    const p =
      (t - SIX_TIMELINE.ballEnterStart) / (SIX_TIMELINE.impactMs - SIX_TIMELINE.ballEnterStart);
    ballPos = {
      x: lerp(ballEntryStart.x, impactStagePoint.x, p),
      y: lerp(ballEntryStart.y, impactStagePoint.y, easeOutCubic(p)),
    };
    ballRotation = lerp(0, -320, p);
    if (t <= SIX_TIMELINE.ballEnterStart + 60) {
      ballOpacity = (t - SIX_TIMELINE.ballEnterStart) / 60;
    }
  } else if (t >= SIX_TIMELINE.impactMs && t <= SIX_TIMELINE.flightEnd) {
    ballVisible = true;
    inOverlay = true;
    const flightElapsedSec = (t - SIX_TIMELINE.impactMs) / 1000;
    const flightDurationSec = (SIX_TIMELINE.flightEnd - SIX_TIMELINE.impactMs) / 1000;
    const projectile = computeViewportExitProjectile({
      origin: impactViewportPoint,
      viewport,
      flightDurationSec,
      gravity: 480,
      targetXRatio: stage.compact ? 0.12 : 0.2,
      exitMarginPx: 44,
      sideMarginPx: 28,
    });
    ballPos = evaluateProjectile(projectile, flightElapsedSec);
    ballRotation = -320 + flightElapsedSec * 540;

    if (t <= SIX_TIMELINE.impactBurstEnd) {
      const burstP =
        (t - SIX_TIMELINE.impactMs) / (SIX_TIMELINE.impactBurstEnd - SIX_TIMELINE.impactMs);
      const squash = Math.sin(burstP * Math.PI) * 0.07;
      scaleX = 1 - squash;
      scaleY = 1 + squash;
    }
  }

  // 4. Impact burst
  const impactVisible = t >= SIX_TIMELINE.impactMs && t <= SIX_TIMELINE.impactBurstEnd + 90;
  const impactProgress = impactVisible
    ? clamp(
        (t - SIX_TIMELINE.impactMs) / (SIX_TIMELINE.impactBurstEnd + 90 - SIX_TIMELINE.impactMs),
        0,
        1,
      )
    : 0;

  let phase: AnimationPhase = typography.phase;
  if (t < SIX_TIMELINE.fadeOutStart) {
    if (t < SIX_TIMELINE.batAppearEnd) phase = "OBJECT_ENTER";
    else if (t < SIX_TIMELINE.impactMs) phase = "OBJECT_ACTION";
    else if (t <= SIX_TIMELINE.impactBurstEnd) phase = "OBJECT_IMPACT";
    else phase = "OBJECT_FOLLOW_THROUGH";
  }

  return {
    kind: "SIX",
    phase,
    elapsedMs: t,
    durationMs: SIX_TIMELINE.totalMs,
    done: t >= SIX_TIMELINE.totalMs,
    stage,
    bat: {
      visible: t < SIX_TIMELINE.objectEndMs,
      opacity: clamp(batOpacity, 0, 1),
      angleDeg: batAngle,
      pivot,
      scale: batScale,
    },
    ball: {
      visible: ballVisible,
      inOverlay,
      position: ballPos,
      rotationDeg: ballRotation,
      scaleX,
      scaleY,
      opacity: clamp(ballOpacity, 0, 1),
      shadowOpacity: 0,
      shadowY: 0,
      shadowScale: 1,
    },
    impact: {
      visible: impactVisible,
      position: impactViewportPoint,
      progress: impactProgress,
      opacity: impactVisible ? 1 - impactProgress : 0,
      radius: stage.compact ? 14 : 22,
    },
    wicket: {
      visible: false,
      opacity: 0,
      leftStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
      centreStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
      rightStump: { angleDeg: 0, offsetX: 0, offsetY: 0 },
      leftBail: { offsetX: 0, offsetY: 0, angleDeg: 0, opacity: 0 },
      rightBail: { offsetX: 0, offsetY: 0, angleDeg: 0, opacity: 0 },
    },
    typography: {
      visible: typography.visible,
      text: "SIX",
      scale: typography.scale,
      opacity: typography.opacity,
      relativeMs: typography.relativeMs,
    },
  };
}
