import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/matches/demo",
}));

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    accessToken: null,
  }),
}));

import { MatchAskWidget } from "../../src/features/ask/components/match-ask-widget";
import { MatchChatWidget } from "../../src/features/chat/components/match-chat-widget";
import { MobileBottomNav } from "../../src/features/live-match/components/mobile-bottom-nav";
import { MobileSheet } from "../../src/features/live-match/components/mobile-sheet";

describe("UI/UX V2 Mobile-First Widgets & Navigation", () => {
  it("renders MatchAskWidget with supported suggestion chips and private label", () => {
    render(<MatchAskWidget matchId="demo" />);
    expect(screen.getByText("Ask AI")).toBeInTheDocument();
    expect(screen.getByText("Ask anything about this match.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Who's on strike?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Last six balls?" })).toBeInTheDocument();
  });

  it("renders MatchChatWidget without technical hub copy and shows sign-in link when signed out", () => {
    render(<MatchChatWidget matchId="demo" />);
    expect(screen.getByText("Fan Chat")).toBeInTheDocument();
    expect(screen.getByText("Join the live conversation.")).toBeInTheDocument();
    expect(screen.queryByText(/connected hubs/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in/i })).toBeInTheDocument();
  });

  it("renders MobileBottomNav with 5 primary destinations and opens More sheet", () => {
    const onOpenAsk = vi.fn();
    const onOpenChat = vi.fn();
    render(<MobileBottomNav matchId="demo" onOpenAsk={onOpenAsk} onOpenChat={onOpenChat} />);
    expect(screen.getByRole("link", { name: "Live" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Scorecard" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    expect(onOpenAsk).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Chat" }));
    expect(onOpenChat).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("dialog", { name: "Match Centre" })).toBeInTheDocument();
  });

  it("closes MobileSheet on Escape", () => {
    const onClose = vi.fn();
    render(
      <MobileSheet open onClose={onClose} title="Ask AI">
        <p>Sheet content</p>
      </MobileSheet>,
    );
    expect(screen.getByRole("dialog", { name: "Ask AI" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
