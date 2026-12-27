"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Ball } from "@krikbuzz/contracts";
import {
  DESKTOP_STAGE_DIMENSIONS,
  MOBILE_STAGE_DIMENSIONS,
  type CricketEventKind,
} from "./animation-constants";
import { evaluateCricketAnimationFrame, startCricketAnimationLoop } from "./animation-controller";
import { getDefaultViewportBounds, type ViewportRect } from "./animation-geometry";
import type { CricketAnimationFrame } from "./animation-types";
import { shouldTriggerCricketAnimation } from "./event-classifier";

interface UseCricketEventAnimationOptions {
  latestBall: Ball | null | undefined;
  isHistoricalQuery: boolean;
  isReconnectReplay?: boolean;
  reducedMotion: boolean;
  animationsEnabled?: boolean;
  compact: boolean;
  stageRef: RefObjectType;
  scoreboardRef?: RefObjectType;
}

type RefObjectType = { current: HTMLElement | null };

function measureStageRect(el: HTMLElement | null, compact: boolean): ViewportRect {
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  const dims = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
  return { left: 260, top: 140, width: dims.width, height: dims.height };
}

/**
 * Triggers signature cricket animations (`SIX`, `FOUR`, `WICKET`) strictly on genuinely
 * new committed live deliveries, suppressing hydration, historical views, reconnect replay,
 * hidden tabs, offscreen scoreboards, and reduced motion.
 */
export function useCricketEventAnimation(options: UseCricketEventAnimationOptions) {
  const {
    latestBall,
    isHistoricalQuery,
    isReconnectReplay = false,
    reducedMotion,
    animationsEnabled = true,
    compact,
    stageRef,
    scoreboardRef,
  } = options;

  const [frame, setFrame] = useState<CricketAnimationFrame | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const hasHydratedRef = useRef(false);
  const cancelLoopRef = useRef<(() => void) | null>(null);
  const isScoreboardVisibleRef = useRef(true);

  useEffect(() => {
    const el = scoreboardRef?.current ?? stageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isScoreboardVisibleRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scoreboardRef, stageRef]);

  const stopAnimation = useCallback(() => {
    if (cancelLoopRef.current) {
      cancelLoopRef.current();
      cancelLoopRef.current = null;
    }
    setFrame(null);
  }, []);

  const playEvent = useCallback(
    (kind: CricketEventKind, speed = 1) => {
      stopAnimation();
      const stage = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
      cancelLoopRef.current = startCricketAnimationLoop({
        kind,
        speed,
        onFrame: (elapsedMs) => {
          const rect = measureStageRect(stageRef.current, compact);
          const viewport = getDefaultViewportBounds();
          setFrame(
            evaluateCricketAnimationFrame({
              kind,
              elapsedMs,
              stage,
              stageRect: rect,
              viewport,
            }),
          );
        },
        onComplete: () => {
          cancelLoopRef.current = null;
          setFrame(null);
        },
      });
    },
    [compact, stageRef, stopAnimation],
  );

  // Stop immediately if user turns on reduced motion or disables animations
  useEffect(() => {
    if (reducedMotion || !animationsEnabled) {
      stopAnimation();
    }
  }, [animationsEnabled, reducedMotion, stopAnimation]);

  // Cleanup on unmount
  useEffect(() => stopAnimation, [stopAnimation]);

  useEffect(() => {
    if (!latestBall) return;

    // First ball present during initial mount/snapshot hydration must not animate
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      seenKeysRef.current.add(
        `${latestBall.matchId}:${latestBall.cycleId}:${latestBall.innings}:${latestBall.seq}`,
      );
      return;
    }

    const kind = shouldTriggerCricketAnimation(latestBall, {
      isInitialHydration: false,
      isHistoricalQuery,
      isReconnectReplay,
      isDocumentHidden: typeof document !== "undefined" ? document.hidden : false,
      isScoreboardVisible: isScoreboardVisibleRef.current,
      prefersReducedMotion: reducedMotion,
      animationsEnabled,
      seenKeys: seenKeysRef.current,
    });

    if (kind) {
      playEvent(kind, 1);
    }
  }, [
    animationsEnabled,
    isHistoricalQuery,
    isReconnectReplay,
    latestBall,
    playEvent,
    reducedMotion,
  ]);

  return {
    frame,
    playEvent,
    stopAnimation,
  };
}
