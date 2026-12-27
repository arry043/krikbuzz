"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, User as UserIcon } from "lucide-react";
import { Badge, Button } from "@krikbuzz/ui";

import { useAuth } from "../hooks/use-auth";
import { useLogout } from "../hooks/use-logout";
import { UserAvatar } from "./user-avatar";

export function AccountMenu() {
  const router = useRouter();
  const { isInitializing, isAuthenticated, user } = useAuth();
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (isInitializing) {
    return (
      <div
        aria-label="Checking session"
        className="h-9 w-24 animate-pulse rounded-[6px] bg-[var(--kb-rule)]"
      />
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Button
          variant="secondary"
          asChild
          className="min-h-[44px] px-2.5 text-xs sm:min-h-[40px] sm:px-3 sm:text-sm"
        >
          <Link href="/login">Sign in</Link>
        </Button>
        <Button
          variant="primary"
          asChild
          className="min-h-[44px] px-2.5 text-xs sm:min-h-[40px] sm:px-3 sm:text-sm"
        >
          <Link href="/signup" aria-label="Create account">
            <span aria-hidden="true" className="min-[375px]:hidden">
              Join
            </span>
            <span className="hidden min-[375px]:inline">Create account</span>
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border-0 bg-transparent p-0 text-sm font-semibold text-[var(--kb-ink)] hover:opacity-90 focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)] sm:min-w-0 sm:max-w-[200px] sm:rounded-[6px] sm:border sm:border-[var(--kb-rule)] sm:bg-[var(--kb-sheet)] sm:px-2.5 sm:py-1.5 sm:hover:border-[var(--kb-control)]"
      >
        <UserAvatar
          name={user.name}
          avatar={user.avatar}
          size="sm"
          className="h-[36px] w-[36px] sm:h-7 sm:w-7"
        />
        <span className="hidden truncate sm:inline">{user.name}</span>
        <ChevronDown
          className="hidden h-4 w-4 shrink-0 text-[var(--kb-secondary)] sm:block"
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Account options"
          className="absolute right-0 z-50 mt-1.5 w-60 rounded-[6px] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] py-1.5 shadow-sm"
        >
          <div className="border-b border-[var(--kb-rule)] px-3.5 py-2.5">
            <p className="truncate text-sm font-bold text-[var(--kb-ink)]">{user.name}</p>
            <p className="truncate text-xs text-[var(--kb-secondary)]">{user.email}</p>
            <div className="mt-1.5">
              <Badge tone={user.role === "admin" ? "amber" : "wash"}>
                {user.role === "admin" ? "Administrator" : "Fan"}
              </Badge>
            </div>
          </div>

          <Link
            href="/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-[var(--kb-ink)] hover:bg-[var(--kb-paper)] focus-visible:outline-[3px] focus-visible:outline-inset focus-visible:outline-[var(--kb-focus-paper)]"
          >
            <UserIcon className="h-4 w-4 text-[var(--kb-secondary)]" aria-hidden="true" />
            <span>Profile</span>
          </Link>

          <button
            type="button"
            role="menuitem"
            disabled={logout.isPending}
            onClick={() => {
              setOpen(false);
              logout.mutate(undefined, {
                onSettled: () => {
                  router.push("/");
                },
              });
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium text-[var(--kb-live)] hover:bg-[var(--kb-paper)] focus-visible:outline-[3px] focus-visible:outline-inset focus-visible:outline-[var(--kb-focus-paper)] disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{logout.isPending ? "Signing out…" : "Log out"}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
