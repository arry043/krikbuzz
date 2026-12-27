"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface MatchNavProps {
  matchId: string;
}

export function MatchNav({ matchId }: MatchNavProps) {
  const pathname = usePathname();
  const base = `/matches/${encodeURIComponent(matchId)}`;

  const links = [
    { label: "Live", href: base, active: pathname === "/" || pathname === base },
    {
      label: "Scorecard",
      href: `${base}/scorecard`,
      active: pathname === `${base}/scorecard`,
    },
    {
      label: "Commentary",
      href: `${base}/commentary`,
      active: pathname === `${base}/commentary`,
    },
    {
      label: "Predict",
      href: `${base}/predictions`,
      active: pathname === `${base}/predictions`,
    },
    {
      label: "Leaderboard",
      href: `${base}/leaderboard`,
      active: pathname === `${base}/leaderboard`,
    },
    {
      label: "Chat",
      href: `${base}/chat`,
      active: pathname === `${base}/chat`,
    },
    {
      label: "Ask",
      href: `${base}/ask`,
      active: pathname === `${base}/ask`,
    },
    {
      label: "Insights",
      href: `${base}/insights`,
      active: pathname === `${base}/insights`,
    },
    { label: "Matches", href: "/matches", active: pathname === "/matches" },
  ];

  return (
    <nav
      aria-label="Match sections"
      className="hidden border-b border-[var(--kb-rule)] bg-[var(--kb-sheet)] md:block"
    >
      <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-3 sm:px-4">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? "page" : undefined}
            className={`inline-flex min-h-[44px] shrink-0 items-center border-b-2 px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--kb-pitch)] ${
              item.active
                ? "border-[var(--kb-pitch)] text-[var(--kb-pitch)]"
                : "border-transparent text-[var(--kb-ink-secondary)] hover:text-[var(--kb-ink)]"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
