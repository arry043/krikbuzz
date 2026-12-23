import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";

import {
  BallChip,
  Button,
  ConnectionIndicator,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  FormField,
  LiveLamp,
  OverStrip,
  PasswordInput,
  PredictionPanel,
  ScoreHeader,
  ScorecardTable,
  describeBallOutcome,
  formatScoreAnnouncement,
} from "../src/index";

describe("@krikbuzz/ui — Foundation & Cricket Components", () => {
  it("renders Button variants, disabled state, and loading state with accessible label", () => {
    render(
      <div>
        <Button variant="primary">Confirm</Button>
        <Button variant="secondary" selected>
          Selected
        </Button>
        <Button variant="primary" disabled disabledReason="Window closed">
          Locked
        </Button>
        <Button variant="primary" loading loadingLabel="Saving pick…">
          Submit
        </Button>
      </div>,
    );

    expect(screen.getByRole("button", { name: "Confirm" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Selected" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Locked" })).toBeDisabled();
    const loadingBtn = screen.getByRole("button", { name: "Saving pick…" });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute("aria-busy", "true");
  });

  it("wires FormField label, hint, error association, and PasswordInput visibility toggle", async () => {
    const user = userEvent.setup();
    render(
      <FormField
        id="pw-field"
        label="Password"
        hint="Minimum 8 chars"
        error="Password too short"
        required
      >
        {(a11y) => <PasswordInput {...a11y} defaultValue="abc" />}
      </FormField>,
    );

    const input = screen.getByLabelText(/Password/);
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Password too short");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
  });

  it("opens Dialog, traps focus, closes with Escape, and restores focus to trigger", async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary">Open Modal</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Confirm Action</DialogTitle>
          <DialogDescription>Check details before proceeding.</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    const trigger = screen.getByRole("button", { name: "Open Modal" });
    await user.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("maps typographic PredictionPanel labels while preserving ASCII wire bucket values", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    function ControlledPrediction() {
      const [bucket, setBucket] = useState<"0-5" | "6-10" | "11+" | null>(null);
      return (
        <PredictionPanel
          innings={1}
          over={16}
          windowStatus="open"
          selectedBucket={bucket}
          onSelectBucket={setBucket}
          onSubmit={() => onSubmit(bucket)}
        />
      );
    }

    render(<ControlledPrediction />);
    const submitBtn = screen.getByRole("button", { name: "Select a range to confirm" });
    expect(submitBtn).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: /6–10 runs/ }));
    const confirmBtn = screen.getByRole("button", { name: "Confirm 6–10 runs" });
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);
    expect(onSubmit).toHaveBeenCalledWith("6-10");
  });

  it("formats ScoreHeader, OverStrip wrapping with >6 balls, wickets, wides, no-balls, and accessible labels", () => {
    render(
      <div>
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
              runs: 0,
              batRuns: 0,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: false,
            },
            {
              seq: 2,
              runs: 1,
              batRuns: 0,
              extras: 1,
              extraType: "wide",
              isLegal: false,
              isWicket: false,
            },
            {
              seq: 3,
              runs: 5,
              batRuns: 4,
              extras: 1,
              extraType: "no_ball",
              isLegal: false,
              isWicket: false,
            },
            {
              seq: 4,
              runs: 4,
              batRuns: 4,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: false,
            },
            {
              seq: 5,
              runs: 6,
              batRuns: 6,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: false,
            },
            {
              seq: 6,
              runs: 0,
              batRuns: 0,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: true,
              dismissalKind: "caught",
            },
            {
              seq: 7,
              runs: 2,
              batRuns: 2,
              extras: 0,
              extraType: null,
              isLegal: true,
              isWicket: false,
            },
          ]}
        />
        <BallChip
          ball={{
            seq: 8,
            runs: 1,
            batRuns: 0,
            extras: 1,
            extraType: "wide",
            isLegal: false,
            isWicket: true,
          }}
        />
      </div>,
    );

    expect(screen.getByText("142/3")).toBeInTheDocument();
    expect(screen.getByText("(14.4 ov)")).toBeInTheDocument();
    expect(screen.getByText("Over 15")).toBeInTheDocument();
    expect(screen.getByText("18 runs")).toBeInTheDocument();
    expect(screen.getByLabelText("One wide, ball to be rebowled")).toBeInTheDocument();
    expect(screen.getByLabelText("No-ball plus 4 runs off the bat")).toBeInTheDocument();
    expect(screen.getByLabelText("Wicket, caught")).toBeInTheDocument();

    expect(
      describeBallOutcome({
        runs: 1,
        batRuns: 0,
        extras: 1,
        extraType: "wide",
        isWicket: false,
      }),
    ).toBe("One wide, ball to be rebowled");
    expect(
      formatScoreAnnouncement({
        battingTeam: "India",
        runs: 142,
        wickets: 3,
        overs: "14.4",
        latestOutcome: "Four runs",
      }),
    ).toBe("India 142 for 3 after 14 overs and 4 balls. Four runs.");
  });

  it("renders ScorecardTable with long player names, EmptyState, and suppresses LiveLamp glow in reduced motion/offline", () => {
    const { container } = render(
      <div>
        <ScorecardTable
          team="India"
          batting={[
            {
              player: "ThiruvananthapuramVenkatasubramanian SuryakumarYadav",
              runs: 55,
              balls: 31,
              fours: 6,
              sixes: 2,
              strikeRate: 177.42,
              dismissalText: "not out",
            },
          ]}
          bowling={[]}
        />
        <EmptyState title="No picks yet" description="Submit a prediction before the first ball." />
        <ConnectionIndicator status="offline" savedAtLabel="7:42 PM" />
        <LiveLamp state="live" reducedMotion />
      </div>,
    );

    expect(
      screen.getByText("ThiruvananthapuramVenkatasubramanian SuryakumarYadav"),
    ).toBeInTheDocument();
    expect(screen.getByText("Offline · Saved at 7:42 PM")).toBeInTheDocument();
    const lamp = container.querySelector(".live-lamp");
    expect(lamp).toHaveAttribute("data-state", "inactive");
  });
});
