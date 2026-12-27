"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader, BrandLogo, Button, PageContainer, ScoreHeader } from "@krikbuzz/ui";
import {
  ANIMATION_DURATIONS_MS,
  DESKTOP_STAGE_DIMENSIONS,
  MOBILE_STAGE_DIMENSIONS,
  type CricketEventKind,
} from "@/features/cricket-animations/animation-constants";
import {
  evaluateCricketAnimationFrame,
  startCricketAnimationLoop,
} from "@/features/cricket-animations/animation-controller";
import {
  getDefaultViewportBounds,
  type ViewportRect,
} from "@/features/cricket-animations/animation-geometry";
import type { CricketAnimationFrame } from "@/features/cricket-animations/animation-types";
import { CricketEventOverlay } from "@/features/cricket-animations/components/CricketEventOverlay";
import { CricketEventStage } from "@/features/cricket-animations/components/CricketEventStage";

function measureRect(el: HTMLElement | null, compact: boolean): ViewportRect {
  if (el) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  const dims = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
  return { left: 260, top: 140, width: dims.width, height: dims.height };
}

export function CricketAnimationsDevClient() {
  const [selectedKind, setSelectedKind] = useState<CricketEventKind>("SIX");
  const [speed, setSpeed] = useState<1 | 0.5 | 0.25>(1);
  const [layoutMode, setLayoutMode] = useState<"desktop" | "mobile">("desktop");
  const [scrubMs, setScrubMs] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [frame, setFrame] = useState<CricketAnimationFrame | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const typographyRef = useRef<HTMLSpanElement | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  const sequenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const compact = layoutMode === "mobile";
  const maxDuration = ANIMATION_DURATIONS_MS[selectedKind];

  const stop = useCallback(() => {
    if (cancelRef.current) {
      cancelRef.current();
      cancelRef.current = null;
    }
    if (sequenceTimerRef.current) {
      clearTimeout(sequenceTimerRef.current);
      sequenceTimerRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const renderAtMs = useCallback(
    (kind: CricketEventKind, elapsedMs: number) => {
      const stage = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
      const rect = measureRect(stageRef.current, compact);
      const viewport = getDefaultViewportBounds();
      setFrame(
        evaluateCricketAnimationFrame({
          kind,
          elapsedMs,
          stage,
          stageRect: rect,
          viewport,
          reducedMotion,
        }),
      );
    },
    [compact, reducedMotion],
  );

  const play = useCallback(
    (kind: CricketEventKind, onDone?: () => void) => {
      stop();
      setSelectedKind(kind);
      setIsPlaying(true);
      const stage = compact ? MOBILE_STAGE_DIMENSIONS : DESKTOP_STAGE_DIMENSIONS;
      cancelRef.current = startCricketAnimationLoop({
        kind,
        speed,
        onFrame: (elapsedMs) => {
          setScrubMs(Math.round(elapsedMs));
          const rect = measureRect(stageRef.current, compact);
          const viewport = getDefaultViewportBounds();
          setFrame(
            evaluateCricketAnimationFrame({
              kind,
              elapsedMs,
              stage,
              stageRect: rect,
              viewport,
              reducedMotion,
            }),
          );
        },
        onComplete: () => {
          cancelRef.current = null;
          setIsPlaying(false);
          setFrame(null);
          onDone?.();
        },
      });
    },
    [compact, reducedMotion, speed, stop],
  );

  const playAll = useCallback(() => {
    play("FOUR", () => {
      sequenceTimerRef.current = setTimeout(() => {
        play("SIX", () => {
          sequenceTimerRef.current = setTimeout(() => {
            play("WICKET");
          }, 250);
        });
      }, 250);
    });
  }, [play]);

  useEffect(() => stop, [stop]);

  return (
    <div className="min-h-screen bg-[var(--kb-canvas)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <span className="rounded bg-[var(--kb-surface-2)] px-2.5 py-1 font-mono text-xs font-semibold">
            DEV ANIMATION LAB
          </span>
        }
      />

      <CricketEventOverlay frame={frame} />

      <div className="mx-auto mt-4 max-w-[1440px]">
        <div
          className={
            compact
              ? "mx-auto w-[375px] overflow-visible border border-[var(--kb-rule)] shadow-sm"
              : "w-full overflow-visible"
          }
        >
          <ScoreHeader
            fixtureTitle="India vs Australia · T20 · Innings 2"
            battingTeam="Australia"
            runs={142}
            wickets={2}
            overs="13.0"
            runRate={10.92}
            target={234}
            runsNeeded={92}
            ballsRemaining={42}
            requiredRunRate={13.14}
            oppositionScore="India 233/3 (20.0)"
            simulated
            feedStatus="live"
            stageSlot={
              <CricketEventStage
                stageRef={stageRef}
                typographyRef={typographyRef}
                frame={frame}
                compact={compact}
              />
            }
          />
        </div>
      </div>

      <PageContainer className="py-6">
        <div className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-bold">Cricket Event Animations Preview</h1>
              <p className="text-sm text-[var(--kb-ink-secondary)]">
                Dev-only inspection harness for FOUR, SIX, and WICKET physics &amp; viewport escape.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={layoutMode === "desktop" ? "primary" : "secondary"}
                onClick={() => {
                  stop();
                  setLayoutMode("desktop");
                }}
              >
                Desktop
              </Button>
              <Button
                variant={layoutMode === "mobile" ? "primary" : "secondary"}
                onClick={() => {
                  stop();
                  setLayoutMode("mobile");
                }}
              >
                Mobile (375px)
              </Button>
              <Button
                variant={reducedMotion ? "primary" : "secondary"}
                onClick={() => {
                  stop();
                  setReducedMotion((v) => !v);
                }}
              >
                {reducedMotion ? "Reduced Motion: ON" : "Reduced Motion: OFF"}
              </Button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button variant="primary" onClick={() => play("FOUR")} data-testid="play-four">
              Play FOUR
            </Button>
            <Button variant="primary" onClick={() => play("SIX")} data-testid="play-six">
              Play SIX
            </Button>
            <Button variant="primary" onClick={() => play("WICKET")} data-testid="play-wicket">
              Play WICKET
            </Button>
            <Button variant="secondary" onClick={playAll} data-testid="play-all">
              Play All
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                stop();
                setFrame(null);
                setScrubMs(0);
              }}
            >
              Reset
            </Button>
          </div>

          <div className="mt-5 grid gap-4 border-t border-[var(--kb-rule)] pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--kb-ink-secondary)]">
                Playback Speed
              </p>
              <div className="mt-2 flex gap-2">
                {([1, 0.5, 0.25] as const).map((s) => (
                  <Button
                    key={s}
                    variant={speed === s ? "primary" : "secondary"}
                    onClick={() => setSpeed(s)}
                  >
                    {s}x
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[var(--kb-ink-secondary)]">
                <span>
                  Timeline Scrubber ({selectedKind} · {frame?.phase ?? "IDLE"})
                </span>
                <span className="kb-tabular font-mono">
                  {scrubMs}ms / {maxDuration}ms {isPlaying ? "(playing)" : ""}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxDuration}
                step={10}
                value={Math.min(scrubMs, maxDuration)}
                onChange={(e) => {
                  stop();
                  const next = Number(e.target.value);
                  setScrubMs(next);
                  renderAtMs(selectedKind, next);
                }}
                aria-label="Animation timeline scrubber"
                className="mt-3 w-full accent-[var(--kb-pitch)]"
              />
            </div>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
