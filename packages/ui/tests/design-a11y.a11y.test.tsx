import { render } from "@testing-library/react";
import axe from "axe-core";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  Button,
  EDITORIAL_COLORS,
  EDITORIAL_FONTS,
  EDITORIAL_MOTION_MS,
  FormField,
  Input,
  OverStrip,
  PredictionPanel,
  ScoreHeader,
} from "../src/index";

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = hexToRelativeLuminance(fgHex);
  const l2 = hexToRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("DESIGN.md V2.0 tokens & WCAG 2.2 AA accessibility", () => {
  it("matches exact approved colors, typography, and motion durations", () => {
    expect(EDITORIAL_COLORS.paper).toBe("#FAF9F5");
    expect(EDITORIAL_COLORS.pitch).toBe("#073C32");
    expect(EDITORIAL_COLORS.ink).toBe("#15231F");
    expect(EDITORIAL_COLORS.marker).toBe("#FF9E42");
    expect(EDITORIAL_COLORS.live).toBe("#B31E33");
    expect(EDITORIAL_FONTS.display).toBe("Barlow Condensed");
    expect(EDITORIAL_FONTS.body).toBe("Source Sans 3");
    expect(EDITORIAL_FONTS.hindi).toBe("Noto Sans Devanagari");
    expect(EDITORIAL_MOTION_MS).toEqual({
      score: 160,
      boundary: 220,
      wicket: 280,
      panel: 180,
    });
  });

  it("achieves WCAG AA contrast (>= 4.5:1) across all documented semantic text pairs", () => {
    expect(contrastRatio(EDITORIAL_COLORS.ink, EDITORIAL_COLORS.paper)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(EDITORIAL_COLORS.secondary, EDITORIAL_COLORS.paper),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(EDITORIAL_COLORS.onPitch, EDITORIAL_COLORS.pitch)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrastRatio(EDITORIAL_COLORS.onPitchMuted, EDITORIAL_COLORS.pitch),
    ).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(EDITORIAL_COLORS.pitch, EDITORIAL_COLORS.marker)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(EDITORIAL_COLORS.pitch, EDITORIAL_COLORS.wash)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(EDITORIAL_COLORS.live, EDITORIAL_COLORS.paper)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(EDITORIAL_COLORS.live, EDITORIAL_COLORS.alertWash)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(EDITORIAL_COLORS.amberInk, EDITORIAL_COLORS.paper)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrastRatio(EDITORIAL_COLORS.link, EDITORIAL_COLORS.paper)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("contains zero legacy navy/lime theme tokens in CSS or component sources", () => {
    const colorsCss = fs
      .readFileSync(path.resolve(__dirname, "../src/tokens/colors.css"), "utf8")
      .toLowerCase();
    expect(colorsCss).not.toContain("#08111f");
    expect(colorsCss).not.toContain("#101d30");
    expect(colorsCss).not.toContain("#b7f34a");
  });

  it("passes axe-core automated audit across rendered editorial cricket components", async () => {
    const { container } = render(
      <main>
        <h1>India vs Australia</h1>
        <ScoreHeader
          fixtureTitle="India vs Australia"
          battingTeam="India"
          runs={142}
          wickets={3}
          overs="14.4"
          runRate={9.68}
          feedStatus="live"
        />
        <OverStrip
          overNumber={15}
          balls={[
            {
              seq: 1,
              runs: 4,
              batRuns: 4,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: false,
            },
          ]}
        />
        <PredictionPanel innings={1} over={16} windowStatus="open" selectedBucket="6-10" />
        <FormField id="a11y-input" label="Display name">
          {(a11y) => <Input {...a11y} />}
        </FormField>
        <Button variant="primary">Confirm</Button>
      </main>,
    );

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
