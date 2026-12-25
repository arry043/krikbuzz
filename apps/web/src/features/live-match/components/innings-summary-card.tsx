"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { InningsSummaryResponse } from "@krikbuzz/contracts";
import { Badge, SectionHeader } from "@krikbuzz/ui";

import { fetchInningsSummaryApi } from "../api/matches.api";
import { useLiveMatchStore } from "../stores/live-match.store";

export function InningsSummaryCard({
  matchId,
  cycleId,
  innings,
  teamName,
}: {
  matchId: string;
  cycleId: number;
  innings: 1 | 2;
  teamName: string;
}) {
  const key = `${cycleId}:${innings}`;
  const liveSummary = useLiveMatchStore((s) => s.inningsSummaries[key]);
  const [fetched, setFetched] = useState<InningsSummaryResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchInningsSummaryApi(matchId, innings, cycleId, controller.signal)
      .then((res) => setFetched(res))
      .catch(() => {});
    return () => controller.abort();
  }, [matchId, innings, cycleId]);

  const summary = liveSummary ?? fetched;

  return (
    <section
      aria-label={`Innings ${innings} intelligence`}
      className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4"
    >
      <SectionHeader
        title="Innings Intelligence"
        subtitle={`${teamName} · Innings ${innings}`}
        action={
          <Badge tone={summary?.status === "ready" ? "live" : "neutral"}>
            {summary?.status === "ready" ? "Verified" : "Preparing"}
          </Badge>
        }
        accentRule
      />

      {!summary || summary.status === "pending" || !summary.paragraph ? (
        <p className="mt-3 text-sm text-[var(--kb-ink-secondary)]">
          Innings complete. Preparing the grounded summary…
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <p className="text-sm leading-relaxed text-[var(--kb-ink)]">{summary.paragraph}</p>

          <div className="space-y-2 border-t border-[var(--kb-rule)] pt-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--kb-ink-secondary)]">
              Three Key Highlights
            </h3>
            <ol className="space-y-2">
              {summary.highlights.slice(0, 3).map((h, idx) => (
                <li
                  key={idx}
                  className="flex items-start justify-between gap-3 rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2 text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[var(--kb-pitch)]">
                      0{idx + 1}
                    </span>
                    <span className="text-[var(--kb-ink)]">{h.text}</span>
                  </div>
                  {h.ballSeqs[0] ? (
                    <Link
                      href={`/matches/${encodeURIComponent(matchId)}/commentary?cycleId=${cycleId}&seq=${h.ballSeqs[0]}`}
                      className="shrink-0 font-mono text-xs font-semibold text-[var(--kb-link)] underline underline-offset-4"
                    >
                      #{h.ballSeqs[0]}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
