"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { AppHeader, BrandLogo, PageContainer } from "@krikbuzz/ui";
import { AccountMenu, useAuthStore } from "@/features/auth";

const ADMIN_LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/matches", label: "Matches" },
  { href: "/admin/simulator", label: "Simulator" },
  { href: "/admin/moderation", label: "Moderation" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/system", label: "System" },
];

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);
  const initialized = authStatus !== "initializing";

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader left={<BrandLogo />} right={<AccountMenu />} />
      <nav
        aria-label="Admin sections"
        className="border-b border-[var(--kb-rule)] bg-[var(--kb-sheet)]"
      >
        <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4">
          {ADMIN_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] shrink-0 items-center border-b-2 px-3 text-sm font-semibold ${
                  active
                    ? "border-[var(--kb-pitch)] text-[var(--kb-ink)]"
                    : "border-transparent text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <PageContainer>
        <main id="main-content" className="space-y-6 py-8">
          <h1 className="font-[family-name:var(--kb-font-display)] text-3xl font-bold tracking-tight">
            {title}
          </h1>

          {!initialized ? (
            <p className="text-sm text-[var(--kb-secondary)]">Verifying administrator session…</p>
          ) : !user || user.role !== "admin" ? (
            <section
              role="alert"
              className="space-y-3 rounded border border-[var(--kb-live)] bg-[var(--kb-alert-wash)] p-6"
            >
              <div className="flex items-center gap-2 font-bold text-[var(--kb-live)]">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                <span>Access Denied — Administrator Permission Required</span>
              </div>
              <p className="text-sm text-[var(--kb-ink)]">
                This console requires a server-verified administrator role. Ordinary fan and guest
                accounts cannot inspect moderation queues, user accounts, or simulator controls.
              </p>
              <Link
                href="/matches/demo"
                className="inline-flex min-h-[40px] items-center rounded bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-[var(--kb-on-pitch)]"
              >
                Return to Live Match
              </Link>
            </section>
          ) : (
            children
          )}
        </main>
      </PageContainer>
    </div>
  );
}
