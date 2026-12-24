import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AccountMenu } from "@/features/auth/components/account-menu";
import { LoginForm } from "@/features/auth/components/login-form";
import { SignupForm } from "@/features/auth/components/signup-form";
import { useAuthStore } from "@/features/auth/stores/auth.store";
import { sanitizeReturnPath } from "@/features/auth/utilities/return-path";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("Frontend Authentication Components & Utilities", () => {
  it("sanitizes returnTo paths safely", () => {
    expect(sanitizeReturnPath("/profile")).toBe("/profile");
    expect(sanitizeReturnPath("/matches/demo?tab=score")).toBe("/matches/demo?tab=score");
    expect(sanitizeReturnPath("https://evil.example.com")).toBe("/");
    expect(sanitizeReturnPath("//evil.example.com")).toBe("/");
    expect(sanitizeReturnPath("/login")).toBe("/");
    expect(sanitizeReturnPath("/signup")).toBe("/");
    expect(sanitizeReturnPath("javascript:alert(1)")).toBe("/");
  });

  it("renders LoginForm with labels, password visibility toggle, and validation", async () => {
    useAuthStore.getState().setGuest();
    renderWithQuery(<LoginForm returnTo="/profile" />);

    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    const toggleBtn = screen.getByRole("button", { name: "Show password" });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
  });

  it("renders SignupForm and validates password confirmation", async () => {
    useAuthStore.getState().setGuest();
    renderWithQuery(<SignupForm />);

    fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "Arif" } });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "arif@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Password123!" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "Mismatch123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
  });

  it("renders AccountMenu for guest and authenticated user", () => {
    useAuthStore.getState().setGuest();
    const { rerender } = renderWithQuery(<AccountMenu />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create account" })).toBeInTheDocument();

    useAuthStore.getState().setAuthenticated("test-token", {
      id: "00000000-0000-4000-8000-000000000001",
      email: "fan@krikbuzz.test",
      name: "Meera Nair",
      role: "fan",
      avatar: null,
    });
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AccountMenu />
      </QueryClientProvider>,
    );

    const menuBtn = screen.getByRole("button", { name: /Account menu for Meera Nair/i });
    expect(menuBtn).toBeInTheDocument();
    fireEvent.click(menuBtn);
    expect(screen.getByRole("menuitem", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Log out" })).toBeInTheDocument();
  });
});
