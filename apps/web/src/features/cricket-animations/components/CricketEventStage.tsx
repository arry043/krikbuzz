"use client";

import type { RefObject } from "react";
import { DESKTOP_STAGE_DIMENSIONS, MOBILE_STAGE_DIMENSIONS } from "../animation-constants";
import type { CricketAnimationFrame } from "../animation-types";
import { CricketBat } from "./CricketBat";
import { CricketWicket } from "./CricketWicket";
import { KrikbuzzLogoBall } from "./KrikbuzzLogoBall";
import { NumberedCricketBall } from "./NumberedCricketBall";

interface CricketEventStageProps {
  stageRef: RefObject<HTMLDivElement | null>;
  frame: CricketAnimationFrame | null;
  compact?: boolean;
  className?: string;
}

/**
 * Dedicated responsive animation anchor embedded inside the dark-green scoreboard.
 * Reserves a stable non-shifting drawing box (`aria-hidden="true"`, `pointer-events: none`)
 * for the bat, stumps, pre-impact delivery, and WICKET bounce.
 */
export function CricketEventStage({
  stageRef,
  frame,
  compact = false,
  className,
}: CricketEventStageProps) {
  const dims = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
  const ballRadius = compact ? 7.5 : 11.5;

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
      {frame ? (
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
    </div>
  );
}
