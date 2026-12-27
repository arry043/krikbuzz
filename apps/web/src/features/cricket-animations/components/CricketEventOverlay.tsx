"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { OVERLAY_Z_INDEX } from "../animation-constants";
import type { CricketAnimationFrame } from "../animation-types";
import { NumberedCricketBall } from "./NumberedCricketBall";

interface CricketEventOverlayProps {
  frame: CricketAnimationFrame | null;
}

const IMPACT_STREAK_ANGLES = [-58, -22, 14, 52];

/**
 * Viewport-level `document.body` portal (`position: fixed; inset: 0; pointer-events: none`)
 * so struck FOUR/SIX balls escape the scoreboard, cross the navbar, and exit the top
 * edge of the viewport unclipped.
 */
export function CricketEventOverlay({ frame }: CricketEventOverlayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !frame) {
    return null;
  }

  const shouldRenderBall = frame.ball.visible && frame.ball.inOverlay && frame.kind !== "WICKET";
  const shouldRenderImpact = frame.impact.visible;

  if (!shouldRenderBall && !shouldRenderImpact) {
    return null;
  }

  const ballRadius = frame.stage.compact ? 8 : 12;
  const streakColor = frame.kind === "SIX" ? "#F59E32" : "#E5F4ED";

  return createPortal(
    <div
      aria-hidden="true"
      data-testid="cricket-event-overlay"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: OVERLAY_Z_INDEX,
        overflow: "hidden",
      }}
    >
      <svg width="100%" height="100%" className="block h-full w-full overflow-visible">
        {/* Crisp brief impact rim & 4 radial speed streaks */}
        {shouldRenderImpact ? (
          <g
            opacity={frame.impact.opacity}
            transform={`translate(${frame.impact.position.x.toFixed(2)}, ${frame.impact.position.y.toFixed(2)})`}
          >
            <circle
              cx="0"
              cy="0"
              r={frame.impact.radius * (0.45 + frame.impact.progress * 0.85)}
              fill="none"
              stroke={streakColor}
              strokeWidth={1.6}
              strokeOpacity={0.85}
            />
            {IMPACT_STREAK_ANGLES.map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const inner = frame.impact.radius * (0.55 + frame.impact.progress * 0.5);
              const outer =
                inner + (frame.stage.compact ? 8 : 13) * (1 - frame.impact.progress * 0.35);
              return (
                <line
                  key={deg}
                  x1={Math.cos(rad) * inner}
                  y1={Math.sin(rad) * inner}
                  x2={Math.cos(rad) * outer}
                  y2={Math.sin(rad) * outer}
                  stroke={streakColor}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        ) : null}

        {/* Post-impact flying ball */}
        {shouldRenderBall ? (
          <g
            opacity={frame.ball.opacity}
            transform={`translate(${frame.ball.position.x.toFixed(2)}, ${frame.ball.position.y.toFixed(2)}) scale(${frame.ball.scaleX.toFixed(3)}, ${frame.ball.scaleY.toFixed(3)})`}
          >
            <NumberedCricketBall
              value={frame.kind === "SIX" ? 6 : 4}
              radius={ballRadius}
              rotationDeg={frame.ball.rotationDeg}
            />
          </g>
        ) : null}
      </svg>
    </div>,
    document.body,
  );
}
