"use client";

import { BALL_COLORS } from "../animation-constants";

interface NumberedCricketBallProps {
  value: 4 | 6;
  radius: number;
  rotationDeg: number;
}

/**
 * Dimensional numbered cricket ball (Orange #F59E32 for SIX, Ivory/Mint for FOUR)
 * with rotating stitched seam and crisp high-contrast numeral.
 */
export function NumberedCricketBall({ value, radius, rotationDeg }: NumberedCricketBallProps) {
  const isSix = value === 6;
  const fillLight = isSix ? "#FFB75E" : "#FFFFFF";
  const fillBase = isSix ? BALL_COLORS.SIX_FILL : BALL_COLORS.FOUR_FILL;
  const fillDark = isSix ? BALL_COLORS.SIX_FILL_DARK : BALL_COLORS.FOUR_FILL_SHADE;
  const seamColor = isSix ? BALL_COLORS.SIX_SEAM : BALL_COLORS.FOUR_SEAM;
  const textColor = isSix ? BALL_COLORS.SIX_TEXT : BALL_COLORS.FOUR_TEXT;
  const strokeRing = isSix ? "#9A4A03" : "#063E33";
  const gradId = isSix ? "kb-ball-six-grad" : "kb-ball-four-grad";

  return (
    <g>
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={fillLight} />
          <stop offset="55%" stopColor={fillBase} />
          <stop offset="100%" stopColor={fillDark} />
        </radialGradient>
      </defs>

      {/* Ball body */}
      <circle
        cx="0"
        cy="0"
        r={radius}
        fill={`url(#${gradId})`}
        stroke={strokeRing}
        strokeWidth="1.2"
      />

      {/* Rotating seam */}
      <g transform={`rotate(${rotationDeg.toFixed(1)})`} opacity="0.88">
        <path
          d={`M ${(-radius * 0.55).toFixed(2)} ${(-radius * 0.72).toFixed(2)} Q 0 0 ${(-radius * 0.55).toFixed(2)} ${(radius * 0.72).toFixed(2)}`}
          fill="none"
          stroke={seamColor}
          strokeWidth={Math.max(1.1, radius * 0.12)}
          strokeLinecap="round"
        />
        <path
          d={`M ${(radius * 0.55).toFixed(2)} ${(-radius * 0.72).toFixed(2)} Q 0 0 ${(radius * 0.55).toFixed(2)} ${(radius * 0.72).toFixed(2)}`}
          fill="none"
          stroke={seamColor}
          strokeWidth={Math.max(1.1, radius * 0.12)}
          strokeLinecap="round"
        />
      </g>

      {/* Specular highlight */}
      <circle
        cx={-radius * 0.34}
        cy={-radius * 0.34}
        r={radius * 0.22}
        fill="#FFFFFF"
        fillOpacity={isSix ? 0.38 : 0.65}
      />

      {/* Crisp centered numeral */}
      <text
        x="0"
        y={radius * 0.34}
        textAnchor="middle"
        fill={textColor}
        fontSize={radius * 1.05}
        fontWeight="800"
        fontFamily="var(--font-sans), system-ui, sans-serif"
      >
        {value}
      </text>
    </g>
  );
}
