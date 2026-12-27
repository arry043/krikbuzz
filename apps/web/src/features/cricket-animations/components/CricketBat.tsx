"use client";

import type { BatFrameState } from "../animation-types";

interface CricketBatProps {
  bat: BatFrameState;
  compact: boolean;
}

/**
 * Dimensional English-willow cricket bat SVG rotated around the handle grip pivot.
 * Local coordinates place the grip pivot at (0, 0) and the sweet spot around (0, sweetSpotY).
 */
export function CricketBat({ bat, compact }: CricketBatProps) {
  if (!bat.visible || bat.opacity <= 0.01) {
    return null;
  }

  const bladeLength = compact ? 52 : 86;
  const bladeWidth = compact ? 13 : 20;
  const halfW = bladeWidth / 2;
  const shoulderY = compact ? 13 : 22;
  const gripTopY = compact ? -5 : -8;
  const handleWidth = compact ? 4.2 : 6.2;
  const halfHandle = handleWidth / 2;

  return (
    <g
      opacity={bat.opacity}
      transform={`translate(${bat.pivot.x.toFixed(2)}, ${bat.pivot.y.toFixed(2)}) rotate(${bat.angleDeg.toFixed(2)}) scale(${bat.scale.toFixed(3)})`}
    >
      <defs>
        <linearGradient id="kb-willow-face" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F5DEB3" />
          <stop offset="48%" stopColor="#E6C288" />
          <stop offset="100%" stopColor="#C89B5B" />
        </linearGradient>
        <linearGradient id="kb-bat-grip" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2A3330" />
          <stop offset="55%" stopColor="#17201D" />
          <stop offset="100%" stopColor="#0E1412" />
        </linearGradient>
      </defs>

      {/* Handle & rubber grip */}
      <rect
        x={-halfHandle}
        y={gripTopY}
        width={handleWidth}
        height={shoulderY - gripTopY + 2}
        rx={halfHandle}
        fill="url(#kb-bat-grip)"
      />
      {/* Subtle grip rib bands */}
      <line
        x1={-halfHandle + 0.5}
        y1={gripTopY + 5}
        x2={halfHandle - 0.5}
        y2={gripTopY + 5}
        stroke="#46544F"
        strokeWidth="0.9"
      />
      <line
        x1={-halfHandle + 0.5}
        y1={gripTopY + 10}
        x2={halfHandle - 0.5}
        y2={gripTopY + 10}
        stroke="#46544F"
        strokeWidth="0.9"
      />

      {/* Willow blade with tapered shoulders and curved toe */}
      <path
        d={`
          M ${-halfHandle} ${shoulderY}
          L ${-halfW} ${shoulderY + 5}
          L ${-halfW} ${bladeLength - 5}
          Q ${-halfW} ${bladeLength} 0 ${bladeLength + 2}
          Q ${halfW} ${bladeLength} ${halfW} ${bladeLength - 5}
          L ${halfW} ${shoulderY + 5}
          L ${halfHandle} ${shoulderY}
          Z
        `}
        fill="url(#kb-willow-face)"
        stroke="#8F6532"
        strokeWidth="0.9"
      />

      {/* Spine bevel highlight */}
      <path
        d={`M 0 ${shoulderY + 4} L 0 ${bladeLength - 3}`}
        stroke="#FFF4DC"
        strokeOpacity="0.65"
        strokeWidth={compact ? 1.4 : 2}
        strokeLinecap="round"
      />

      {/* Subtle wood grain lines */}
      <path
        d={`M ${-halfW * 0.45} ${shoulderY + 8} L ${-halfW * 0.45} ${bladeLength - 8}`}
        stroke="#B8874A"
        strokeOpacity="0.45"
        strokeWidth="0.7"
      />
      <path
        d={`M ${halfW * 0.45} ${shoulderY + 8} L ${halfW * 0.45} ${bladeLength - 8}`}
        stroke="#B8874A"
        strokeOpacity="0.45"
        strokeWidth="0.7"
      />

      {/* Brand band accent */}
      <rect
        x={-halfW + 1.2}
        y={shoulderY + (bladeLength - shoulderY) * 0.28}
        width={bladeWidth - 2.4}
        height={compact ? 4 : 6}
        rx="1"
        fill="#063E33"
        fillOpacity="0.88"
      />
    </g>
  );
}
