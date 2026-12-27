import { BAT_GEOMETRY, type StageDimensions } from "./animation-constants";

export interface Point2D {
  x: number;
  y: number;
}

export interface ViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportBounds {
  width: number;
  height: number;
}

/**
 * Computes the world-space position of a point on a rotating rigid body
 * rotated clockwise by `angleDeg` around `(pivot.x, pivot.y)` in SVG coordinates.
 */
export function rotatePointAroundPivot(
  pivot: Point2D,
  localOffset: Point2D,
  angleDeg: number,
): Point2D {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: pivot.x + localOffset.x * cos - localOffset.y * sin,
    y: pivot.y + localOffset.x * sin + localOffset.y * cos,
  };
}

export function getBatPivotInStage(stage: StageDimensions): Point2D {
  return {
    x: stage.width * BAT_GEOMETRY.pivotXRatio,
    y: stage.height * BAT_GEOMETRY.pivotYRatio,
  };
}

export function getBatSweetSpotOffset(stage: StageDimensions): Point2D {
  return {
    x: 0,
    y: stage.height * BAT_GEOMETRY.sweetSpotRatio,
  };
}

export function getBatSweetSpotAtAngle(stage: StageDimensions, angleDeg: number): Point2D {
  return rotatePointAroundPivot(getBatPivotInStage(stage), getBatSweetSpotOffset(stage), angleDeg);
}

/**
 * Converts a coordinate in stage logical space (`0..stage.width`, `0..stage.height`)
 * into fixed viewport coordinates using the stage element's live bounding rect.
 */
export function stageToViewportPoint(
  point: Point2D,
  stage: StageDimensions,
  rect: ViewportRect,
): Point2D {
  const scaleX = stage.width > 0 ? rect.width / stage.width : 1;
  const scaleY = stage.height > 0 ? rect.height / stage.height : 1;
  return {
    x: rect.left + point.x * scaleX,
    y: rect.top + point.y * scaleY,
  };
}

export function getDefaultViewportBounds(): ViewportBounds {
  if (typeof window === "undefined") {
    return { width: 1280, height: 800 };
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}
