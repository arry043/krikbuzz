"use client";

import { use, type ReactNode } from "react";
import { AppHeader, Badge, BrandLogo } from "@krikbuzz/ui";

import { AccountMenu } from "@/features/auth";
import { MatchNav } from "@/features/live-match/components/match-nav";
import { useLiveMatch } from "@/features/live-match/hooks/use-live-match";

export default function MatchLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  // Single persistent WebSocket connection across Live, Scorecard, and Commentary tabs
  const { match } = useLiveMatch(id);

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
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
      <MatchNav matchId={id} />
      {children}
    </div>
  );
}
