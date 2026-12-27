import {
  ANIMATION_DURATIONS_MS,
  type CricketEventKind,
  type StageDimensions,
} from "./animation-constants";
import type { ViewportBounds, ViewportRect } from "./animation-geometry";
import type { CricketAnimationFrame } from "./animation-types";
import { evaluateFourFrame } from "./four-animation";
import { evaluateSixFrame } from "./six-animation";
import { evaluateWicketFrame } from "./wicket-animation";

export function evaluateCricketAnimationFrame(options: {
  kind: CricketEventKind;
  elapsedMs: number;
  stage: StageDimensions;
  stageRect: ViewportRect;
  viewport: ViewportBounds;
  reducedMotion?: boolean;
}): CricketAnimationFrame {
  const { kind, elapsedMs, stage, stageRect, viewport, reducedMotion = false } = options;
  switch (kind) {
    case "SIX":
      return evaluateSixFrame(elapsedMs, stage, stageRect, viewport, reducedMotion);
    case "FOUR":
      return evaluateFourFrame(elapsedMs, stage, stageRect, viewport, reducedMotion);
    case "WICKET":
      return evaluateWicketFrame(elapsedMs, stage, stageRect, reducedMotion);
  }
}

export interface AnimationPlaybackOptions {
  kind: CricketEventKind;
  speed?: number;
  onFrame: (elapsedMs: number) => void;
  onComplete: () => void;
}

/**
 * Single `requestAnimationFrame` clock with clean cancellation and zero leaked timers.
 */
export function startCricketAnimationLoop(options: AnimationPlaybackOptions): () => void {
  const { kind, speed = 1, onFrame, onComplete } = options;
  const durationMs = ANIMATION_DURATIONS_MS[kind];
  let rafId: number | null = null;
  let cancelled = false;
  let startTime: number | null = null;

  const tick = (now: number) => {
    if (cancelled) return;
    if (startTime === null) {
      startTime = now;
    }
    const elapsedMs = (now - startTime) * speed;
    if (elapsedMs >= durationMs) {
      onFrame(durationMs);
      rafId = null;
      onComplete();
      return;
    }
    onFrame(elapsedMs);
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
