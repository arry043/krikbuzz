import { clamp, type Point2D, type ViewportBounds } from "./animation-geometry";

export function easeOutCubic(t: number): number {
  const p = clamp(t, 0, 1);
  return 1 - Math.pow(1 - p, 3);
}

export function easeInOutCubic(t: number): number {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

export function easeInQuad(t: number): number {
  const p = clamp(t, 0, 1);
  return p * p;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export interface ProjectileParams {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  gravity: number;
}

export function evaluateProjectile(params: ProjectileParams, elapsedSec: number): Point2D {
  const t = Math.max(0, elapsedSec);
  return {
    x: params.x0 + params.vx * t,
    y: params.y0 + params.vy * t + 0.5 * params.gravity * t * t,
  };
}

export function evaluateAngularMotion(
  theta0Deg: number,
  omega0DegPerSec: number,
  alphaDegPerSec2: number,
  elapsedSec: number,
): number {
  const t = Math.max(0, elapsedSec);
  return theta0Deg + omega0DegPerSec * t + 0.5 * alphaDegPerSec2 * t * t;
}

/**
 * Computes initial projectile velocity `(vx, vy)` so a ball launched from `origin`
 * crosses the top of the viewport (`y = -exitMarginPx`) within `flightDurationSec`,
 * while staying horizontally clamped inside `[sideMarginPx, viewport.width - sideMarginPx]`
 * so narrow mobile screens never clip the ball off the side before exiting the top.
 */
export function computeViewportExitProjectile(options: {
  origin: Point2D;
  viewport: ViewportBounds;
  flightDurationSec: number;
  gravity: number;
  targetXRatio: number;
  exitMarginPx?: number;
  sideMarginPx?: number;
}): ProjectileParams {
  const {
    origin,
    viewport,
    flightDurationSec,
    gravity,
    targetXRatio,
    exitMarginPx = 40,
    sideMarginPx = 28,
  } = options;

  const targetY = -exitMarginPx;
  const rawTargetX = origin.x + viewport.width * targetXRatio;
  const clampedTargetX = clamp(
    rawTargetX,
    sideMarginPx,
    Math.max(sideMarginPx, viewport.width - sideMarginPx),
  );

  const T = Math.max(0.25, flightDurationSec);
  const vx = (clampedTargetX - origin.x) / T;
  const vy = (targetY - origin.y - 0.5 * gravity * T * T) / T;

  return {
    x0: origin.x,
    y0: origin.y,
    vx,
    vy,
    gravity,
  };
}
