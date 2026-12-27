"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  ClipboardList,
  Download,
  MessageCircle,
  MoreHorizontal,
  Radio,
  Settings,
  Sparkles,
  Target,
  Trophy,
  Tv,
  FileText,
} from "lucide-react";
import { usePwa } from "@/features/pwa/use-pwa";
import { MobileSheet } from "./mobile-sheet";

export interface MobileBottomNavProps {
  matchId: string;
  activeSheet?: "ask" | "chat" | null;
  onOpenAsk?: () => void;
  onOpenChat?: () => void;
}

/**
 * Persistent mobile-only bottom navigation bar (5 destinations) with iOS safe-area support.
 */
export function MobileBottomNav({
  matchId,
  activeSheet = null,
  onOpenAsk,
  onOpenChat,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const { canInstallPrompt, isStandalone, promptInstall } = usePwa();
  const base = `/matches/${encodeURIComponent(matchId)}`;

  const isLive = (pathname === "/" || pathname === base) && !activeSheet;
  const isScorecard = pathname === `${base}/scorecard`;
  const isAsk = activeSheet === "ask" || pathname === `${base}/ask`;
  const isChat = activeSheet === "chat" || pathname === `${base}/chat`;

  const moreLinks = [
    { label: "Ball-by-Ball Commentary", href: `${base}/commentary`, icon: FileText },
    { label: "Next-Over Predictions", href: `${base}/predictions`, icon: Target },
    { label: "Leaderboard", href: `${base}/leaderboard`, icon: Trophy },
    { label: "Match Insights & Replay", href: `${base}/insights`, icon: BarChart3 },
    { label: "All Matches", href: "/matches", icon: Tv },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  const itemClass = (active: boolean) =>
    `flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[11px] font-semibold transition-colors ${
      active ? "text-[var(--kb-pitch)]" : "text-[var(--kb-secondary)] hover:text-[var(--kb-ink)]"
    }`;

  return (
    <>
      <nav
        aria-label="Mobile match navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--kb-rule)] bg-[var(--kb-sheet)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto flex max-w-lg items-stretch">
          <Link
            href={base}
            aria-current={isLive ? "page" : undefined}
            className={itemClass(isLive)}
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Live</span>
          </Link>

          <Link
            href={`${base}/scorecard`}
            aria-current={isScorecard ? "page" : undefined}
            className={itemClass(isScorecard)}
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Scorecard</span>
          </Link>

          {onOpenAsk ? (
            <button
              type="button"
              onClick={onOpenAsk}
              aria-pressed={activeSheet === "ask"}
              className={itemClass(isAsk)}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Ask AI</span>
            </button>
          ) : (
            <Link
              href={`${base}/ask`}
              aria-current={isAsk ? "page" : undefined}
              className={itemClass(isAsk)}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Ask AI</span>
            </Link>
          )}

          {onOpenChat ? (
            <button
              type="button"
              onClick={onOpenChat}
              aria-pressed={activeSheet === "chat"}
              className={itemClass(isChat)}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Chat</span>
            </button>
          ) : (
            <Link
              href={`${base}/chat`}
              aria-current={isChat ? "page" : undefined}
              className={itemClass(isChat)}
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Chat</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={itemClass(moreOpen)}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <MobileSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Match Centre">
        <div className="grid grid-cols-1 gap-2">
          {canInstallPrompt && !isStandalone ? (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                void promptInstall();
              }}
              className="flex min-h-[44px] items-center gap-3 rounded-[var(--kb-radius-sm)] border border-[var(--kb-pitch)]/30 bg-[var(--kb-paper)] px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--kb-pitch)] hover:bg-[var(--kb-sheet)]"
            >
              <Download className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
              <span>Install Krikbuzz Live App</span>
            </button>
          ) : null}
          {moreLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-[44px] items-center gap-3 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3.5 py-2.5 text-sm font-semibold text-[var(--kb-ink)] hover:bg-[var(--kb-paper)]"
              >
                <Icon className="h-4 w-4 text-[var(--kb-pitch)]" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </MobileSheet>
    </>
  );
}
