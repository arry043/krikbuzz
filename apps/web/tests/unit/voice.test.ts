import { describe, expect, it } from "vitest";
import { formatCricketSpeechText } from "../../src/features/ask/hooks/use-voice-ask";

describe("PHASE-11 Voice Cricket-Aware Spoken Formatting", () => {
  it("formats cricket scores, overs, and run rates cleanly for speech synthesis", () => {
    expect(formatCricketSpeechText("India are 142/3 after 14.4 overs (CRR 9.68).")).toBe(
      "India are 142 runs for 3 wickets after 14 overs and 4 balls (current run rate 9.68).",
    );
    expect(formatCricketSpeechText("RRR is 8.06")).toBe("required run rate is 8.06");
  });
});
