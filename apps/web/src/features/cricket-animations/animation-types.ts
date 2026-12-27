import type { AnimationPhase, CricketEventKind, StageDimensions } from "./animation-constants";
import type { Point2D } from "./animation-geometry";

export interface BatFrameState {
  visible: boolean;
  opacity: number;
  angleDeg: number;
  pivot: Point2D;
  scale: number;
}

export interface BallFrameState {
  visible: boolean;
  inOverlay: boolean;
  position: Point2D;
  rotationDeg: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  shadowOpacity: number;
  shadowY: number;
  shadowScale: number;
}

export interface ImpactBurstState {
  visible: boolean;
  position: Point2D;
  progress: number;
  opacity: number;
  radius: number;
}

export interface StumpPieceState {
  angleDeg: number;
  offsetX: number;
  offsetY: number;
}

export interface BailPieceState {
  offsetX: number;
  offsetY: number;
  angleDeg: number;
  opacity: number;
}

export interface WicketFrameState {
  visible: boolean;
  opacity: number;
  leftStump: StumpPieceState;
  centreStump: StumpPieceState;
  rightStump: StumpPieceState;
  leftBail: BailPieceState;
  rightBail: BailPieceState;
}

export interface TypographyFrameState {
  visible: boolean;
  text: CricketEventKind;
  scale: number;
  opacity: number;
  relativeMs: number;
}

export interface CricketAnimationFrame {
  kind: CricketEventKind;
  phase: AnimationPhase;
  elapsedMs: number;
  durationMs: number;
  done: boolean;
  stage: StageDimensions;
  bat: BatFrameState;
  ball: BallFrameState;
  impact: ImpactBurstState;
  wicket: WicketFrameState;
  typography: TypographyFrameState;
}
