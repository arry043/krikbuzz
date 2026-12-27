"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Ball } from "@krikbuzz/contracts";
import {
  DESKTOP_STAGE_DIMENSIONS,
  EVENT_FADE_START_MS,
  MOBILE_STAGE_DIMENSIONS,
  type CricketEventKind,
} from "./animation-constants";
import { evaluateCricketAnimationFrame, startCricketAnimationLoop } from "./animation-controller";
import { getDefaultViewportBounds, type ViewportRect } from "./animation-geometry";
import type { CricketAnimationFrame } from "./animation-types";
import { shouldTriggerCricketAnimation } from "./event-classifier";
import { evaluateKineticTypography } from "./kinetic-typography";

interface UseCricketEventAnimationOptions {
  latestBall: Ball | null | undefined;
  isHistoricalQuery: boolean;
  isReconnectReplay?: boolean;
  reducedMotion: boolean;
  animationsEnabled?: boolean;
  compact: boolean;
  stageRef: RefObjectType;
  typographyRef?: { current: HTMLSpanElement | null };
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
 * hidden tabs, and offscreen scoreboards.
 *
 * Uses compositor-only direct DOM updates for the typography hold/exit phase once objects
 * have faded out, avoiding per-frame React state updates.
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
    typographyRef,
    scoreboardRef,
  } = options;

  const [frame, setFrame] = useState<CricketAnimationFrame | null>(null);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const hasHydratedRef = useRef(false);
  const cancelLoopRef = useRef<(() => void) | null>(null);
  const transitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isScoreboardVisibleRef = useRef(true);
  const activeKindRef = useRef<CricketEventKind | null>(null);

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
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (cancelLoopRef.current) {
      cancelLoopRef.current();
      cancelLoopRef.current = null;
    }
    activeKindRef.current = null;
    setFrame(null);
  }, []);

  const startLoop = useCallback(
    (kind: CricketEventKind, speed = 1) => {
      const stage = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
      const fadeStartMs = EVENT_FADE_START_MS[kind];
      let typographyMounted = false;
      activeKindRef.current = kind;

      cancelLoopRef.current = startCricketAnimationLoop({
        kind,
        speed,
        onFrame: (elapsedMs) => {
          const rect = measureStageRect(stageRef.current, compact);
          const viewport = getDefaultViewportBounds();

          // Once objects have finished fading & typography span is mounted, drive
          // typography via direct compositor DOM mutation without React re-renders.
          if (typographyMounted && typographyRef?.current && elapsedMs > fadeStartMs + 450) {
            const typo = evaluateKineticTypography(kind, elapsedMs - fadeStartMs, reducedMotion);
            typographyRef.current.style.transform = `translate(-50%, -50%) skewX(-6deg) scale(${typo.scale.toFixed(4)})`;
            typographyRef.current.style.opacity = typo.opacity.toFixed(4);
            return;
          }

          const nextFrame = evaluateCricketAnimationFrame({
            kind,
            elapsedMs,
            stage,
            stageRect: rect,
            viewport,
            reducedMotion,
          });
          if (nextFrame.typography.visible) {
            typographyMounted = true;
          }
          setFrame(nextFrame);
        },
        onComplete: () => {
          cancelLoopRef.current = null;
          activeKindRef.current = null;
          setFrame(null);
        },
      });
    },
    [compact, reducedMotion, stageRef, typographyRef],
  );

  const playEvent = useCallback(
    (kind: CricketEventKind, speed = 1) => {
      const wasActive = activeKindRef.current !== null;
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }
      if (cancelLoopRef.current) {
        cancelLoopRef.current();
        cancelLoopRef.current = null;
      }

      if (wasActive && typographyRef?.current) {
        // Gracefully fade previous celebration over ~120ms before starting the latest
        typographyRef.current.style.transition = "opacity 120ms ease-out";
        typographyRef.current.style.opacity = "0";
        transitionTimerRef.current = setTimeout(() => {
          transitionTimerRef.current = null;
          setFrame(null);
          startLoop(kind, speed);
        }, 120);
        return;
      }

      setFrame(null);
      startLoop(kind, speed);
    },
    [startLoop, typographyRef],
  );

  useEffect(() => {
    if (!animationsEnabled) {
      stopAnimation();
    }
  }, [animationsEnabled, stopAnimation]);

  useEffect(() => stopAnimation, [stopAnimation]);

  useEffect(() => {
    if (!latestBall) return;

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
      prefersReducedMotion: false,
      animationsEnabled,
      seenKeys: seenKeysRef.current,
    });

    if (kind) {
      playEvent(kind, 1);
    }
  }, [animationsEnabled, isHistoricalQuery, isReconnectReplay, latestBall, playEvent]);

  return {
    frame,
    playEvent,
    stopAnimation,
  };
}
