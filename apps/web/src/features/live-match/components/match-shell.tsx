"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppHeader, Badge, BrandLogo } from "@krikbuzz/ui";

import { AccountMenu } from "@/features/auth";
import { useLiveMatch } from "../hooks/use-live-match";
import { MatchNav } from "./match-nav";
import { MobileBottomNav } from "./mobile-bottom-nav";

export function MatchShell({ matchId, children }: { matchId: string; children: ReactNode }) {
  // Single persistent WebSocket connection across Live, Scorecard, and Commentary tabs
  const { match } = useLiveMatch(matchId);
  const pathname = usePathname();
  const base = `/matches/${encodeURIComponent(matchId)}`;
  const isLiveRoute = pathname === "/" || pathname === base;

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] pb-16 text-[var(--kb-ink)] md:pb-0">
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            {match ? (
              <Badge tone="neutral" className="hidden md:inline-flex">
                Cycle {match.cycleId} · Seq {match.lastSeq}
              </Badge>
            ) : null}
            <AccountMenu />
          </div>
        }
      />
      <MatchNav matchId={matchId} />
      {children}
      {!isLiveRoute ? <MobileBottomNav matchId={matchId} /> : null}
    </div>
  );
}
