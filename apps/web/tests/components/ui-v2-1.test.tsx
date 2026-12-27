import { render, screen } from "@testing-library/react";
import { Download } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Button, LiveLamp } from "@krikbuzz/ui";

import {
  extractInitials,
  getAvatarColor,
  shouldGroupWithPrevious,
} from "../../src/features/chat/utils/chat-ui";

describe("UI/UX V2.1 Button Alignment, Avatars, Grouping & Live Motion", () => {
  it("renders Button with horizontal inline-flex layout for icon + label", () => {
    render(
      <Button variant="secondary">
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>Install App</span>
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Install App" });
    expect(btn.className).toContain("inline-flex");
    expect(btn.className).toContain("flex-row");
    expect(btn.className).toContain("items-center");
  });

  it("extracts Unicode-safe initials and deterministic avatar colors", () => {
    expect(extractInitials("Mohd Arif Ansari")).toBe("MA");
    expect(extractInitials("Virat Kohli")).toBe("VK");
    expect(extractInitials("Arif")).toBe("A");
    expect(extractInitials("विराट कोहली")).toBe("वको".slice(0, 1) + "क");
    expect(getAvatarColor("user-1")).toBe(getAvatarColor("user-1"));
  });

  it("groups consecutive messages from the same sender within 2 minutes", () => {
    const m1 = {
      id: "1",
      matchId: "demo",
      author: { id: "u1", name: "Arif", avatar: null },
      text: "Hello",
      createdAt: "2026-12-27T10:00:00.000Z",
    };
    const m2 = { ...m1, id: "2", createdAt: "2026-12-27T10:00:30.000Z" };
    const m3 = { ...m1, id: "3", createdAt: "2026-12-27T10:05:00.000Z" };
    const m4 = {
      ...m1,
      id: "4",
      author: { id: "u2", name: "Bob", avatar: null },
      createdAt: "2026-12-27T10:00:40.000Z",
    };

    expect(shouldGroupWithPrevious(m1, m2)).toBe(true);
    expect(shouldGroupWithPrevious(m1, m3)).toBe(false);
    expect(shouldGroupWithPrevious(m1, m4)).toBe(false);
  });

  it("sets LiveLamp data-state for live, reconnecting, offline, and reduced-motion", () => {
    const { container, rerender } = render(<LiveLamp state="live" />);
    expect(container.querySelector(".live-lamp")).toHaveAttribute("data-state", "live");

    rerender(<LiveLamp state="reconnecting" />);
    expect(container.querySelector(".live-lamp")).toHaveAttribute("data-state", "reconnecting");

    rerender(<LiveLamp state="offline" />);
    expect(container.querySelector(".live-lamp")).toHaveAttribute("data-state", "offline");

    rerender(<LiveLamp state="live" reducedMotion />);
    expect(container.querySelector(".live-lamp")).toHaveAttribute("data-state", "inactive");
  });
});
