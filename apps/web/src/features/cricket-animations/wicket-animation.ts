import { WICKET_TIMELINE, type AnimationPhase, type StageDimensions } from "./animation-constants";
import { clamp, stageToViewportPoint, type ViewportRect } from "./animation-geometry";
import { easeInQuad, easeOutCubic, lerp } from "./animation-physics";
import type { CricketAnimationFrame } from "./animation-types";
import { evaluateKineticTypography } from "./kinetic-typography";

export function evaluateWicketFrame(
  elapsedMs: number,
  stage: StageDimensions,
  stageRect: ViewportRect,
  reducedMotion = false,
): CricketAnimationFrame {
  const t = clamp(elapsedMs, 0, WICKET_TIMELINE.totalMs);
  const typography = evaluateKineticTypography(
    "WICKET",
    t - WICKET_TIMELINE.fadeOutStart,
    reducedMotion,
  );

  if (reducedMotion) {
    return {
      kind: "WICKET",
      phase: typography.phase,
      elapsedMs: t,
      durationMs: WICKET_TIMELINE.totalMs,
      done: t >= WICKET_TIMELINE.totalMs,
      stage,
      bat: { visible: false, opacity: 0, angleDeg: 0, pivot: { x: 0, y: 0 }, scale: 1 },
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
        text: "WICKET",
        scale: typography.scale,
        opacity: typography.opacity,
        relativeMs: typography.relativeMs,
      },
    };
  }

  const groundY = stage.height * 0.86;
  const wicketCenterX = stage.width * 0.34;
  const stumpHeight = stage.compact ? 38 : 62;
  const impactY = groundY - stumpHeight * 0.62;

  const entryX = stage.width + 20;
  const entryY = groundY - stumpHeight * 0.78;
  const bounceX = stage.width * 0.66;

  // 1. Stumps appear & fade out cleanly over [fadeOutStart..objectEndMs]
  let wicketOpacity = t < WICKET_TIMELINE.objectEndMs ? 1 : 0;
  if (t <= WICKET_TIMELINE.stumpsAppearEnd) {
    wicketOpacity = easeOutCubic(t / WICKET_TIMELINE.stumpsAppearEnd);
  } else if (t >= WICKET_TIMELINE.fadeOutStart && t <= WICKET_TIMELINE.objectEndMs) {
    wicketOpacity =
      1 -
      (t - WICKET_TIMELINE.fadeOutStart) /
        (WICKET_TIMELINE.objectEndMs - WICKET_TIMELINE.fadeOutStart);
  }

  // 2. Ball trajectory
  let ballVisible = false;
  let ballX = entryX;
  let ballY = entryY;
  let ballRot = 0;
  let ballOpacity = 1;

  if (t >= WICKET_TIMELINE.ballEnterStart && t < WICKET_TIMELINE.bounceMs) {
    ballVisible = true;
    const p =
      (t - WICKET_TIMELINE.ballEnterStart) /
      (WICKET_TIMELINE.bounceMs - WICKET_TIMELINE.ballEnterStart);
    ballX = lerp(entryX, bounceX, p);
    ballY = lerp(entryY, groundY - 4, easeInQuad(p));
    ballRot = lerp(0, -340, p);
    if (t <= WICKET_TIMELINE.ballEnterStart + 50) {
      ballOpacity = (t - WICKET_TIMELINE.ballEnterStart) / 50;
    }
  } else if (t >= WICKET_TIMELINE.bounceMs && t < WICKET_TIMELINE.impactMs) {
    ballVisible = true;
    const p =
      (t - WICKET_TIMELINE.bounceMs) / (WICKET_TIMELINE.impactMs - WICKET_TIMELINE.bounceMs);
    ballX = lerp(bounceX, wicketCenterX, p);
    const arcLift = Math.sin(p * Math.PI) * (stage.compact ? 6 : 10);
    ballY = lerp(groundY - 4, impactY, easeOutCubic(p)) - arcLift;
    ballRot = lerp(-340, -640, p);
  } else if (t >= WICKET_TIMELINE.impactMs && t <= WICKET_TIMELINE.ballDeflectEnd) {
    ballVisible = true;
    const p =
      (t - WICKET_TIMELINE.impactMs) / (WICKET_TIMELINE.ballDeflectEnd - WICKET_TIMELINE.impactMs);
    ballX = lerp(wicketCenterX, wicketCenterX - (stage.compact ? 26 : 44), easeOutCubic(p));
    ballY = lerp(impactY, groundY - 6, easeInQuad(p));
    ballRot = lerp(-640, -820, p);
    if (t >= WICKET_TIMELINE.ballDeflectEnd - 150) {
      ballOpacity = (WICKET_TIMELINE.ballDeflectEnd - t) / 150;
    }
  }

  const heightAboveGround = Math.max(0, groundY - ballY);
  const shadowOpacity = ballVisible
    ? clamp(0.45 - heightAboveGround / (stage.height * 1.4), 0.1, 0.45)
    : 0;
  const shadowScale = clamp(1 - heightAboveGround / (stage.height * 1.8), 0.55, 1);

  // 3. Independent bail launches
  const bailTimeSec = Math.max(0, (t - WICKET_TIMELINE.impactMs) / 1000);
  const leftBailOpacity =
    t < WICKET_TIMELINE.impactMs ? 1 : clamp(1 - (t - WICKET_TIMELINE.impactMs - 260) / 280, 0, 1);
  const rightBailOpacity =
    t < WICKET_TIMELINE.impactMs ? 1 : clamp(1 - (t - WICKET_TIMELINE.impactMs - 300) / 280, 0, 1);

  const leftBail = {
    offsetX: t >= WICKET_TIMELINE.impactMs ? -48 * bailTimeSec : 0,
    offsetY:
      t >= WICKET_TIMELINE.impactMs
        ? -135 * bailTimeSec + 0.5 * 520 * bailTimeSec * bailTimeSec
        : 0,
    angleDeg: t >= WICKET_TIMELINE.impactMs ? -540 * bailTimeSec : 0,
    opacity: leftBailOpacity,
  };

  const rightBail = {
    offsetX: t >= WICKET_TIMELINE.impactMs ? 58 * bailTimeSec : 0,
    offsetY:
      t >= WICKET_TIMELINE.impactMs
        ? -150 * bailTimeSec + 0.5 * 520 * bailTimeSec * bailTimeSec
        : 0,
    angleDeg: t >= WICKET_TIMELINE.impactMs ? 620 * bailTimeSec : 0,
    opacity: rightBailOpacity,
  };

  // 4. Staggered independent stump collapses
  const computeStumpFall = (startMs: number, targetDeg: number, driftX: number) => {
    if (t <= startMs) {
      return { angleDeg: 0, offsetX: 0, offsetY: 0 };
    }
    const dur = WICKET_TIMELINE.stumpsCollapseEnd - startMs;
    const p = easeInQuad(clamp((t - startMs) / dur, 0, 1));
    return {
      angleDeg: lerp(0, targetDeg, p),
      offsetX: lerp(0, driftX, p),
      offsetY: lerp(0, stage.compact ? 2 : 3, p),
    };
  };

  const centreStump = computeStumpFall(WICKET_TIMELINE.centreFallStart, -76, -8);
  const leftStump = computeStumpFall(WICKET_TIMELINE.leftFallStart, -58, -11);
  const rightStump = computeStumpFall(WICKET_TIMELINE.rightFallStart, 42, 6);

  const impactViewportPoint = stageToViewportPoint(
    { x: wicketCenterX, y: impactY },
    stage,
    stageRect,
  );
  const impactVisible = t >= WICKET_TIMELINE.impactMs && t <= WICKET_TIMELINE.impactMs + 140;
  const impactProgress = impactVisible ? clamp((t - WICKET_TIMELINE.impactMs) / 140, 0, 1) : 0;

  let phase: AnimationPhase = typography.phase;
  if (t < WICKET_TIMELINE.fadeOutStart) {
    if (t < WICKET_TIMELINE.stumpsAppearEnd) phase = "OBJECT_ENTER";
    else if (t < WICKET_TIMELINE.impactMs) phase = "OBJECT_ACTION";
    else if (t <= WICKET_TIMELINE.bailsLaunchEnd) phase = "OBJECT_IMPACT";
    else phase = "OBJECT_FOLLOW_THROUGH";
  }

  return {
    kind: "WICKET",
    phase,
    elapsedMs: t,
    durationMs: WICKET_TIMELINE.totalMs,
    done: t >= WICKET_TIMELINE.totalMs,
    stage,
    bat: {
      visible: false,
      opacity: 0,
      angleDeg: 0,
      pivot: { x: 0, y: 0 },
      scale: 1,
    },
    ball: {
      visible: ballVisible,
      inOverlay: false,
      position: { x: ballX, y: ballY },
      rotationDeg: ballRot,
      scaleX: 1,
      scaleY: 1,
      opacity: clamp(ballOpacity, 0, 1),
      shadowOpacity,
      shadowY: groundY,
      shadowScale,
    },
    impact: {
      visible: impactVisible,
      position: impactViewportPoint,
      progress: impactProgress,
      opacity: impactVisible ? 1 - impactProgress : 0,
      radius: stage.compact ? 10 : 15,
    },
    wicket: {
      visible: t < WICKET_TIMELINE.objectEndMs,
      opacity: clamp(wicketOpacity, 0, 1),
      leftStump,
      centreStump,
      rightStump,
      leftBail,
      rightBail,
    },
    typography: {
      visible: typography.visible,
      text: "WICKET",
      scale: typography.scale,
      opacity: typography.opacity,
      relativeMs: typography.relativeMs,
    },
  };
}
