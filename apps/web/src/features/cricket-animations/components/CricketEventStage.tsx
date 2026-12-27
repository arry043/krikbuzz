"use client";

import { useEffect, useState, type RefObject } from "react";
import {
  DESKTOP_STAGE_DIMENSIONS,
  MOBILE_STAGE_DIMENSIONS,
  TYPOGRAPHY_COLORS,
} from "../animation-constants";
import type { CricketAnimationFrame } from "../animation-types";
import { computeTypographyFontSize } from "../kinetic-typography";
import { CricketBat } from "./CricketBat";
import { CricketWicket } from "./CricketWicket";
import { KrikbuzzLogoBall } from "./KrikbuzzLogoBall";
import { NumberedCricketBall } from "./NumberedCricketBall";

interface CricketEventStageProps {
  stageRef: RefObject<HTMLDivElement | null>;
  typographyRef?: RefObject<HTMLSpanElement | null>;
  frame: CricketAnimationFrame | null;
  compact?: boolean;
  className?: string;
}

/**
 * Dedicated responsive animation anchor embedded inside the dark-green scoreboard.
 * Reserves a stable non-shifting drawing box (`aria-hidden="true"`, `pointer-events: none`)
 * for the bat, stumps, pre-impact delivery, WICKET bounce, and synchronized kinetic typography.
 */
export function CricketEventStage({
  stageRef,
  typographyRef,
  frame,
  compact = false,
  className,
}: CricketEventStageProps) {
  const dims = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
  const ballRadius = compact ? 7.5 : 11.5;

  const [measuredSize, setMeasuredSize] = useState<{ width: number; height: number }>({
    width: dims.width,
    height: dims.height,
  });

  useEffect(() => {
    setMeasuredSize({ width: dims.width, height: dims.height });
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setMeasuredSize({ width, height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [dims.height, dims.width, stageRef]);

  const showObjects =
    frame !== null &&
    (frame.bat.visible || frame.wicket.visible || (frame.ball.visible && !frame.ball.inOverlay));

  const typo = frame?.typography;
  const fontSizePx = typo
    ? computeTypographyFontSize(typo.text, measuredSize.width, measuredSize.height)
    : 0;
  const textColor = typo ? TYPOGRAPHY_COLORS[typo.text] : "#FFFFFF";

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      data-testid={compact ? "cricket-event-stage-mobile" : "cricket-event-stage-desktop"}
      className={
        className ??
        (compact
          ? "pointer-events-none relative h-[68px] w-[136px] shrink-0 select-none overflow-visible"
          : "pointer-events-none relative h-[112px] w-[240px] shrink-0 select-none overflow-visible")
      }
    >
      {showObjects && frame ? (
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${dims.width} ${dims.height}`}
          fill="none"
          className="overflow-visible"
        >
          {/* Ground shadow for WICKET ball */}
          {frame.kind === "WICKET" && frame.ball.shadowOpacity > 0.01 ? (
            <ellipse
              cx={frame.ball.position.x}
              cy={frame.ball.shadowY + 1.5}
              rx={ballRadius * 0.9 * frame.ball.shadowScale}
              ry={compact ? 1.8 : 2.6}
              fill="#021D18"
              fillOpacity={frame.ball.shadowOpacity}
            />
          ) : null}

          <CricketWicket wicket={frame.wicket} stage={dims} />
          <CricketBat bat={frame.bat} compact={compact} />

          {/* Pre-impact ball or WICKET ball inside local stage */}
          {frame.ball.visible && !frame.ball.inOverlay ? (
            <g
              opacity={frame.ball.opacity}
              transform={`translate(${frame.ball.position.x.toFixed(2)}, ${frame.ball.position.y.toFixed(2)}) scale(${frame.ball.scaleX.toFixed(3)}, ${frame.ball.scaleY.toFixed(3)})`}
            >
              {frame.kind === "WICKET" ? (
                <KrikbuzzLogoBall radius={ballRadius} rotationDeg={frame.ball.rotationDeg} />
              ) : (
                <NumberedCricketBall
                  value={frame.kind === "SIX" ? 6 : 4}
                  radius={ballRadius}
                  rotationDeg={frame.ball.rotationDeg}
                />
              )}
            </g>
          ) : null}
        </svg>
      ) : null}

      {/* Synchronized kinetic typography centered in the exact same animation stage */}
      {typo && typo.visible ? (
        <span
          ref={typographyRef}
          data-testid="cricket-event-typography"
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transformOrigin: "50% 50%",
            transform: `translate(-50%, -50%) skewX(-6deg) scale(${typo.scale.toFixed(4)})`,
            opacity: typo.opacity.toFixed(4),
            color: textColor,
            fontFamily: '"Barlow Condensed", var(--kb-font-display), sans-serif',
            fontWeight: 900,
            fontSize: `${fontSizePx}px`,
            lineHeight: 0.92,
            letterSpacing: "-0.02em",
            textTransform: "uppercase",
            textAlign: "center",
            whiteSpace: "nowrap",
            textShadow: "0 3px 12px rgba(2, 29, 24, 0.58)",
            willChange: "transform, opacity",
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          {typo.text}
        </span>
      ) : null}
    </div>
  );
}
