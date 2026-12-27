import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Ball } from "@krikbuzz/contracts";
import {
  DESKTOP_STAGE_DIMENSIONS,
  FOUR_TIMELINE,
  MOBILE_STAGE_DIMENSIONS,
  SIX_TIMELINE,
  WICKET_TIMELINE,
} from "../../src/features/cricket-animations/animation-constants";
import { startCricketAnimationLoop } from "../../src/features/cricket-animations/animation-controller";
import { getBatSweetSpotAtAngle } from "../../src/features/cricket-animations/animation-geometry";
import {
  computeViewportExitProjectile,
  evaluateProjectile,
} from "../../src/features/cricket-animations/animation-physics";
import {
  classifyCricketBallEvent,
  shouldTriggerCricketAnimation,
} from "../../src/features/cricket-animations/event-classifier";
import {
  computeTypographyFontSize,
  evaluateKineticTypography,
} from "../../src/features/cricket-animations/kinetic-typography";
import { evaluateFourFrame } from "../../src/features/cricket-animations/four-animation";
import { evaluateSixFrame } from "../../src/features/cricket-animations/six-animation";
import { evaluateWicketFrame } from "../../src/features/cricket-animations/wicket-animation";

function makeBall(overrides: Partial<Ball> = {}): Ball {
  return {
    id: "ball-1",
    matchId: "demo",
    cycleId: 5,
    innings: 2,
    seq: 1105,
    over: 14,
    ball: 1,
    isLegal: true,
    runs: 0,
    batRuns: 0,
    extras: 0,
    extraType: null,
    isWicket: false,
    dismissal: null,
    striker: "Marcus Stoinis",
    nonStriker: "Mitchell Marsh",
    bowler: "Jasprit Bumrah",
    score: { runs: 142, wickets: 2, overs: "13.1", legalBalls: 79, runRate: 10.78 },
    timestamp: "2026-12-27T12:00:00.000Z",
    ...overrides,
  };
}

describe("cricket-animations event classification", () => {
  it("classifies WICKET with highest priority", () => {
    expect(classifyCricketBallEvent(makeBall({ isWicket: true, batRuns: 4 }))).toBe("WICKET");
  });

  it("classifies SIX only when batRuns === 6 and ignores extras/overthrows", () => {
    expect(classifyCricketBallEvent(makeBall({ batRuns: 6, runs: 6 }))).toBe("SIX");
    expect(classifyCricketBallEvent(makeBall({ batRuns: 2, runs: 6, extras: 4 }))).toBeNull();
  });

  it("classifies FOUR only when batRuns === 4 and ignores byes/leg-byes/wides/running 4", () => {
    expect(classifyCricketBallEvent(makeBall({ batRuns: 4, runs: 4 }))).toBe("FOUR");
    expect(
      classifyCricketBallEvent(makeBall({ batRuns: 0, runs: 4, extras: 4, extraType: "bye" })),
    ).toBeNull();
    expect(
      classifyCricketBallEvent(makeBall({ batRuns: 0, runs: 5, extras: 5, extraType: "wide" })),
    ).toBeNull();
    expect(
      classifyCricketBallEvent(makeBall({ batRuns: 3, runs: 4, extras: 1, extraType: "no_ball" })),
    ).toBeNull();
  });

  it("deduplicates by matchId:cycleId:innings:seq and suppresses hydration, replay, hidden, and reduced motion", () => {
    const seen = new Set<string>();
    const six = makeBall({ batRuns: 6, runs: 6, seq: 1106 });

    expect(
      shouldTriggerCricketAnimation(six, { isInitialHydration: true, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { isHistoricalQuery: true, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { isReconnectReplay: true, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { isDocumentHidden: true, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { isScoreboardVisible: false, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { prefersReducedMotion: true, seenKeys: seen }),
    ).toBeNull();
    expect(
      shouldTriggerCricketAnimation(six, { animationsEnabled: false, seenKeys: seen }),
    ).toBeNull();

    expect(shouldTriggerCricketAnimation(six, { seenKeys: seen })).toBe("SIX");
    expect(shouldTriggerCricketAnimation(six, { seenKeys: seen })).toBeNull();
  });
});

describe("cricket-animations physics & collision alignment", () => {
  const desktopRect = { left: 300, top: 130, width: 240, height: 112 };
  const desktopViewport = { width: 1280, height: 800 };
  const mobileRect = { left: 210, top: 140, width: 136, height: 68 };
  const mobileViewport = { width: 320, height: 568 };

  it("aligns SIX ball with bat sweet spot right at impact (550ms) and exits top of viewport", () => {
    const preImpact = evaluateSixFrame(
      SIX_TIMELINE.impactMs - 1,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
      desktopViewport,
    );
    const atImpact = evaluateSixFrame(
      SIX_TIMELINE.impactMs,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
      desktopViewport,
    );
    const sweetSpot = getBatSweetSpotAtAngle(DESKTOP_STAGE_DIMENSIONS, -28);

    expect(Math.abs(preImpact.ball.position.x - sweetSpot.x)).toBeLessThan(1);
    expect(Math.abs(preImpact.ball.position.y - sweetSpot.y)).toBeLessThan(1);
    expect(atImpact.ball.inOverlay).toBe(true);

    const atExit = evaluateSixFrame(
      SIX_TIMELINE.flightEnd,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
      desktopViewport,
    );
    expect(atExit.ball.position.y).toBeLessThan(0);
  });

  it("aligns FOUR ball with bat sweet spot at 480ms and clamps horizontal flight on 320px mobile", () => {
    const atImpact = evaluateFourFrame(
      FOUR_TIMELINE.impactMs,
      MOBILE_STAGE_DIMENSIONS,
      mobileRect,
      mobileViewport,
    );
    expect(atImpact.ball.inOverlay).toBe(true);

    const proj = computeViewportExitProjectile({
      origin: { x: 240, y: 180 },
      viewport: mobileViewport,
      flightDurationSec: (FOUR_TIMELINE.flightEnd - FOUR_TIMELINE.impactMs) / 1000,
      gravity: 190,
      targetXRatio: 0.34,
    });
    const endPos = evaluateProjectile(
      proj,
      (FOUR_TIMELINE.flightEnd - FOUR_TIMELINE.impactMs) / 1000,
    );
    expect(endPos.y).toBeLessThan(0);
    expect(endPos.x).toBeGreaterThanOrEqual(28);
    expect(endPos.x).toBeLessThanOrEqual(mobileViewport.width - 28);
  });

  it("models WICKET bounce at 480ms, stump hit at 730ms, and staggered collapse", () => {
    const atImpact = evaluateWicketFrame(
      WICKET_TIMELINE.impactMs,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
    );
    expect(atImpact.ball.visible).toBe(true);
    expect(atImpact.wicket.visible).toBe(true);

    const midCollapse = evaluateWicketFrame(950, DESKTOP_STAGE_DIMENSIONS, desktopRect);
    expect(Math.abs(midCollapse.wicket.centreStump.angleDeg)).toBeGreaterThan(
      Math.abs(midCollapse.wicket.leftStump.angleDeg),
    );
    expect(midCollapse.wicket.leftBail.offsetY).not.toBe(0);
    expect(midCollapse.wicket.rightBail.offsetX).toBeGreaterThan(0);
  });
});

describe("cricket-animations 100-cycle cleanup", () => {
  beforeEach(() => {
    let id = 0;
    vi.stubGlobal("window", {
      requestAnimationFrame: vi.fn(() => ++id),
      cancelAnimationFrame: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancels every scheduled animation frame across 100 sequential cycles", () => {
    const cancelSpy = window.cancelAnimationFrame as ReturnType<typeof vi.fn>;
    for (let i = 0; i < 100; i += 1) {
      const stop = startCricketAnimationLoop({
        kind: i % 3 === 0 ? "SIX" : i % 3 === 1 ? "FOUR" : "WICKET",
        onFrame: () => {},
        onComplete: () => {},
      });
      stop();
    }
    expect(cancelSpy).toHaveBeenCalledTimes(100);
  });
});

describe("cricket-animations kinetic typography", () => {
  const desktopRect = { left: 260, top: 130, width: 240, height: 112 };
  const desktopViewport = { width: 1280, height: 800 };

  it("follows exact scale and opacity keyframes with spring overshoot and recoil", () => {
    const check = (ms: number, scale: number, opacity: number) => {
      const f = evaluateKineticTypography("SIX", ms, false);
      expect(f.scale).toBeCloseTo(scale, 3);
      expect(f.opacity).toBeCloseTo(opacity, 3);
    };

    check(0, 0, 0);
    check(60, 0.2, 0.25);
    check(130, 0.65, 0.72);
    check(200, 1.03, 1.0);
    check(250, 1.1, 1.0);
    check(340, 0.97, 1.0);
    check(420, 1.015, 1.0);
    check(500, 1.0, 1.0);
    check(850, 1.0, 1.0);
    check(1200, 1.0, 1.0);
    check(1350, 1.015, 0.85);
    check(1500, 1.035, 0.4);
    expect(evaluateKineticTypography("SIX", 1650, false).visible).toBe(false);
  });

  it("starts typography at the exact frame objects begin fading (zero gap)", () => {
    const sixFade = evaluateSixFrame(
      SIX_TIMELINE.fadeOutStart,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
      desktopViewport,
    );
    expect(sixFade.bat.visible).toBe(true);
    expect(sixFade.typography.visible).toBe(true);
    expect(sixFade.typography.relativeMs).toBe(0);

    const fourFade = evaluateFourFrame(
      FOUR_TIMELINE.fadeOutStart,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
      desktopViewport,
    );
    expect(fourFade.bat.visible).toBe(true);
    expect(fourFade.typography.visible).toBe(true);
    expect(fourFade.typography.relativeMs).toBe(0);

    const wicketFade = evaluateWicketFrame(
      WICKET_TIMELINE.fadeOutStart,
      DESKTOP_STAGE_DIMENSIONS,
      desktopRect,
    );
    expect(wicketFade.wicket.visible).toBe(true);
    expect(wicketFade.typography.visible).toBe(true);
    expect(wicketFade.typography.relativeMs).toBe(0);
  });

  it("disables scaling overshoot and renders static opacity fade under reducedMotion", () => {
    const f = evaluateKineticTypography("WICKET", 250, true);
    expect(f.scale).toBe(1);
    expect(f.opacity).toBe(1);
  });

  it("sizes SIX > FOUR > WICKET responsively for desktop and mobile stages", () => {
    const dSix = computeTypographyFontSize("SIX", 240, 112);
    const dFour = computeTypographyFontSize("FOUR", 240, 112);
    const dWicket = computeTypographyFontSize("WICKET", 240, 112);
    expect(dSix).toBeGreaterThan(dFour);
    expect(dFour).toBeGreaterThan(dWicket);
    expect(dSix).toBeGreaterThanOrEqual(90);
    expect(dWicket).toBeGreaterThanOrEqual(55);

    const mSix = computeTypographyFontSize("SIX", 136, 68);
    const mFour = computeTypographyFontSize("FOUR", 136, 68);
    const mWicket = computeTypographyFontSize("WICKET", 136, 68);
    expect(mSix).toBeGreaterThan(mFour);
    expect(mFour).toBeGreaterThan(mWicket);
    expect(mSix).toBeGreaterThanOrEqual(42);
    expect(mWicket).toBeGreaterThanOrEqual(26);
  });
});
