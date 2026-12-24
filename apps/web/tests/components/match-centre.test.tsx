import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ConnectionBanner } from "../../src/features/live-match/components/connection-banner";

describe("PHASE-06 ConnectionBanner & Live Announcements", () => {
  it("renders delayed state with last updated timestamp and Retry button", () => {
    const onRetry = vi.fn();
    render(
      <ConnectionBanner
        feedStatus="delayed"
        lastUpdatedAt={Date.now() - 10_000}
        errorMessage={null}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText(/Live feed delayed/i)).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", { name: "Retry" });
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders offline state with saved score timestamp", () => {
    render(
      <ConnectionBanner feedStatus="offline" lastUpdatedAt={Date.now()} errorMessage={null} />,
    );
    expect(screen.getByText(/You're offline/i)).toBeInTheDocument();
    expect(screen.getByText(/Showing the last saved score/i)).toBeInTheDocument();
  });

  it("allows pausing and resuming live screen-reader score announcements", () => {
    const onToggle = vi.fn();
    render(
      <ConnectionBanner
        feedStatus="live"
        lastUpdatedAt={Date.now()}
        errorMessage={null}
        announcementsEnabled={true}
        onToggleAnnouncements={onToggle}
        announcementText="India, 120 for 2"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("India, 120 for 2");
    const muteBtn = screen.getByRole("button", { name: /Pause live score announcements/i });
    fireEvent.click(muteBtn);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
