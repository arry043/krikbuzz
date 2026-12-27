import { FOUR_TIMELINE, type AnimationPhase, type StageDimensions } from "./animation-constants";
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

const START_ANGLE = -10;
const BACKLIFT_ANGLE = 32;
const IMPACT_ANGLE = -22;
const FOLLOW_THROUGH_ANGLE = -74;

export function evaluateFourFrame(
  elapsedMs: number,
  stage: StageDimensions,
  stageRect: ViewportRect,
  viewport: ViewportBounds,
  reducedMotion = false,
): CricketAnimationFrame {
  const t = clamp(elapsedMs, 0, FOUR_TIMELINE.totalMs);
  const pivot = getBatPivotInStage(stage);
  const typography = evaluateKineticTypography(
    "FOUR",
    t - FOUR_TIMELINE.fadeOutStart,
    reducedMotion,
  );

  if (reducedMotion) {
    return {
      kind: "FOUR",
      phase: typography.phase,
      elapsedMs: t,
      durationMs: FOUR_TIMELINE.totalMs,
      done: t >= FOUR_TIMELINE.totalMs,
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
        text: "FOUR",
        scale: typography.scale,
        opacity: typography.opacity,
        relativeMs: typography.relativeMs,
      },
    };
  }

  let batAngle = START_ANGLE;
  let batOpacity = t < FOUR_TIMELINE.objectEndMs ? 1 : 0;
  let batScale = 1;

  if (t <= FOUR_TIMELINE.batAppearEnd) {
    const p = easeOutCubic(t / FOUR_TIMELINE.batAppearEnd);
    batOpacity = p;
    batScale = lerp(0.94, 1, p);
    batAngle = lerp(-2, START_ANGLE, p);
  } else if (t <= FOUR_TIMELINE.backliftEnd) {
    const p = easeInOutCubic(
      (t - FOUR_TIMELINE.batAppearEnd) / (FOUR_TIMELINE.backliftEnd - FOUR_TIMELINE.batAppearEnd),
    );
    batAngle = lerp(START_ANGLE, BACKLIFT_ANGLE, p);
  } else if (t <= FOUR_TIMELINE.impactMs) {
    const p = easeInOutCubic(
      (t - FOUR_TIMELINE.swingStart) / (FOUR_TIMELINE.impactMs - FOUR_TIMELINE.swingStart),
    );
    batAngle = lerp(BACKLIFT_ANGLE, IMPACT_ANGLE, p);
  } else if (t <= FOUR_TIMELINE.objectEndMs) {
    const p = easeOutCubic(
      (t - FOUR_TIMELINE.impactMs) / (FOUR_TIMELINE.objectEndMs - FOUR_TIMELINE.impactMs),
    );
    batAngle = lerp(IMPACT_ANGLE, FOLLOW_THROUGH_ANGLE, p);
    if (t >= FOUR_TIMELINE.fadeOutStart) {
      batOpacity =
        1 -
        (t - FOUR_TIMELINE.fadeOutStart) / (FOUR_TIMELINE.objectEndMs - FOUR_TIMELINE.fadeOutStart);
    }
  }

  const impactStagePoint = getBatSweetSpotAtAngle(stage, IMPACT_ANGLE);
  const impactViewportPoint = stageToViewportPoint(impactStagePoint, stage, stageRect);

  const ballEntryStart = {
    x: stage.width + 24,
    y: Math.max(18, impactStagePoint.y - stage.height * 0.08),
  };

  let ballVisible = false;
  let inOverlay = false;
  let ballPos = { ...ballEntryStart };
  let ballRotation = 0;
  let scaleX = 1;
  let scaleY = 1;
  let ballOpacity = 1;

  if (t >= FOUR_TIMELINE.ballEnterStart && t < FOUR_TIMELINE.impactMs) {
    ballVisible = true;
    const p =
      (t - FOUR_TIMELINE.ballEnterStart) / (FOUR_TIMELINE.impactMs - FOUR_TIMELINE.ballEnterStart);
    ballPos = {
      x: lerp(ballEntryStart.x, impactStagePoint.x, p),
      y: lerp(ballEntryStart.y, impactStagePoint.y, easeOutCubic(p)),
    };
    ballRotation = lerp(0, -260, p);
    if (t <= FOUR_TIMELINE.ballEnterStart + 50) {
      ballOpacity = (t - FOUR_TIMELINE.ballEnterStart) / 50;
    }
  } else if (t >= FOUR_TIMELINE.impactMs && t <= FOUR_TIMELINE.flightEnd) {
    ballVisible = true;
    inOverlay = true;
    const flightElapsedSec = (t - FOUR_TIMELINE.impactMs) / 1000;
    const flightDurationSec = (FOUR_TIMELINE.flightEnd - FOUR_TIMELINE.impactMs) / 1000;
    const projectile = computeViewportExitProjectile({
      origin: impactViewportPoint,
      viewport,
      flightDurationSec,
      gravity: 190,
      targetXRatio: stage.compact ? 0.16 : 0.34,
      exitMarginPx: 40,
      sideMarginPx: 28,
    });
    ballPos = evaluateProjectile(projectile, flightElapsedSec);
    ballRotation = -260 + flightElapsedSec * 480;

    if (t <= FOUR_TIMELINE.impactBurstEnd) {
      const burstP =
        (t - FOUR_TIMELINE.impactMs) / (FOUR_TIMELINE.impactBurstEnd - FOUR_TIMELINE.impactMs);
      const squash = Math.sin(burstP * Math.PI) * 0.055;
      scaleX = 1 - squash;
      scaleY = 1 + squash;
    }
  }

  const impactVisible = t >= FOUR_TIMELINE.impactMs && t <= FOUR_TIMELINE.impactBurstEnd + 70;
  const impactProgress = impactVisible
    ? clamp(
        (t - FOUR_TIMELINE.impactMs) / (FOUR_TIMELINE.impactBurstEnd + 70 - FOUR_TIMELINE.impactMs),
        0,
        1,
      )
    : 0;

  let phase: AnimationPhase = typography.phase;
  if (t < FOUR_TIMELINE.fadeOutStart) {
    if (t < FOUR_TIMELINE.batAppearEnd) phase = "OBJECT_ENTER";
    else if (t < FOUR_TIMELINE.impactMs) phase = "OBJECT_ACTION";
    else if (t <= FOUR_TIMELINE.impactBurstEnd) phase = "OBJECT_IMPACT";
    else phase = "OBJECT_FOLLOW_THROUGH";
  }

  return {
    kind: "FOUR",
    phase,
    elapsedMs: t,
    durationMs: FOUR_TIMELINE.totalMs,
    done: t >= FOUR_TIMELINE.totalMs,
    stage,
    bat: {
      visible: t < FOUR_TIMELINE.objectEndMs,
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
      radius: stage.compact ? 11 : 17,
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
      text: "FOUR",
      scale: typography.scale,
      opacity: typography.opacity,
      relativeMs: typography.relativeMs,
    },
  };
}
