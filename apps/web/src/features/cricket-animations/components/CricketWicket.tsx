"use client";

import type { StageDimensions } from "../animation-constants";
import type { WicketFrameState } from "../animation-types";

interface CricketWicketProps {
  wicket: WicketFrameState;
  stage: StageDimensions;
}

/**
 * Three independent wooden stumps and two independent bails with ground shadows.
 * Each stump rotates from its base contact point; each bail translates & spins independently.
 */
export function CricketWicket({ wicket, stage }: CricketWicketProps) {
  if (!wicket.visible || wicket.opacity <= 0.01) {
    return null;
  }

  const groundY = stage.height * 0.86;
  const centerX = stage.width * 0.34;
  const stumpSpacing = stage.compact ? 7 : 11;
  const stumpWidth = stage.compact ? 3.2 : 4.5;
  const stumpHeight = stage.compact ? 38 : 62;
  const bailHeight = stage.compact ? 2.4 : 3.2;

  const stumps = [
    { key: "left", x: centerX - stumpSpacing, state: wicket.leftStump },
    { key: "centre", x: centerX, state: wicket.centreStump },
    { key: "right", x: centerX + stumpSpacing, state: wicket.rightStump },
  ] as const;

  const leftBailBaseX = centerX - stumpSpacing / 2;
  const rightBailBaseX = centerX + stumpSpacing / 2;
  const bailY = groundY - stumpHeight - bailHeight * 0.7;

  return (
    <g opacity={wicket.opacity}>
      <defs>
        <linearGradient id="kb-stump-wood" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F8E2B4" />
          <stop offset="55%" stopColor="#E1B878" />
          <stop offset="100%" stopColor="#B88446" />
        </linearGradient>
      </defs>

      {/* Subtle ground shadow */}
      <ellipse
        cx={centerX}
        cy={groundY + 1.5}
        rx={stumpSpacing * 1.9}
        ry={stage.compact ? 2.2 : 3.2}
        fill="#021D18"
        fillOpacity="0.45"
      />

      {/* Three independent stumps */}
      {stumps.map(({ key, x, state }) => (
        <g
          key={key}
          transform={`translate(${(x + state.offsetX).toFixed(2)}, ${(groundY + state.offsetY).toFixed(2)}) rotate(${state.angleDeg.toFixed(2)})`}
        >
          <rect
            x={-stumpWidth / 2}
            y={-stumpHeight}
            width={stumpWidth}
            height={stumpHeight}
            rx={stumpWidth / 2}
            fill="url(#kb-stump-wood)"
            stroke="#7C5324"
            strokeWidth="0.6"
          />
          {/* Subtle top collar */}
          <rect
            x={-stumpWidth / 2}
            y={-stumpHeight + 2}
            width={stumpWidth}
            height={stage.compact ? 2 : 3}
            fill="#F5A044"
            fillOpacity="0.9"
          />
        </g>
      ))}

      {/* Left bail */}
      {wicket.leftBail.opacity > 0.01 ? (
        <g
          opacity={wicket.leftBail.opacity}
          transform={`translate(${(leftBailBaseX + wicket.leftBail.offsetX).toFixed(2)}, ${(bailY + wicket.leftBail.offsetY).toFixed(2)}) rotate(${wicket.leftBail.angleDeg.toFixed(2)})`}
        >
          <rect
            x={-stumpSpacing * 0.46}
            y={-bailHeight / 2}
            width={stumpSpacing * 0.92}
            height={bailHeight}
            rx={bailHeight / 2}
            fill="#FBE6BC"
            stroke="#7C5324"
            strokeWidth="0.6"
          />
        </g>
      ) : null}

      {/* Right bail */}
      {wicket.rightBail.opacity > 0.01 ? (
        <g
          opacity={wicket.rightBail.opacity}
          transform={`translate(${(rightBailBaseX + wicket.rightBail.offsetX).toFixed(2)}, ${(bailY + wicket.rightBail.offsetY).toFixed(2)}) rotate(${wicket.rightBail.angleDeg.toFixed(2)})`}
        >
          <rect
            x={-stumpSpacing * 0.46}
            y={-bailHeight / 2}
            width={stumpSpacing * 0.92}
            height={bailHeight}
            rx={bailHeight / 2}
            fill="#FBE6BC"
            stroke="#7C5324"
            strokeWidth="0.6"
          />
        </g>
      ) : null}
    </g>
  );
}
