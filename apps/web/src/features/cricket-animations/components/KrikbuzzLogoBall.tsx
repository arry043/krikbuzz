"use client";

import { BALL_COLORS } from "../animation-constants";

interface KrikbuzzLogoBallProps {
  radius: number;
  rotationDeg: number;
}

/**
 * Rotating Krikbuzz logo cricket ball preserving the exact 24x24 BrandMark seam geometry.
 */
export function KrikbuzzLogoBall({ radius, rotationDeg }: KrikbuzzLogoBallProps) {
  const scale = radius / 11;

  return (
    <g
      transform={`rotate(${rotationDeg.toFixed(1)}) scale(${scale.toFixed(3)}) translate(-12, -12)`}
    >
      <circle
        cx="12"
        cy="12"
        r="11"
        fill={BALL_COLORS.WICKET_FILL}
        stroke="#042F28"
        strokeWidth="0.8"
      />
      <path
        d="M6.2 4.8C9.8 8.9 9.8 15.1 6.2 19.2"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M17.8 4.8C14.2 8.9 14.2 15.1 17.8 19.2"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M5.4 8.2L7.3 8.9"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M6.0 12L8.0 12"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M5.4 15.8L7.3 15.1"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M18.6 8.2L16.7 8.9"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M18.0 12L16.0 12"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M18.6 15.8L16.7 15.1"
        stroke={BALL_COLORS.WICKET_SEAM}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </g>
  );
}
