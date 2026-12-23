import * as React from "react";
import type { ExtraType } from "@krikbuzz/contracts";
import { cn } from "../utilities/cn";
import {
  describeBallOutcome,
  formatBallChipLabel,
  formatNullableRate,
} from "../utilities/cricket-a11y";

export interface BallChipItem {
  seq: number;
  runs: number;
  batRuns: number;
  extras: number;
  extraType: ExtraType | null;
  isLegal: boolean;
  isWicket: boolean;
  dismissalKind?: string | null;
}

export function BallChip({
  ball,
  highlightLatest = false,
  className,
}: {
  ball: BallChipItem;
  highlightLatest?: boolean;
  className?: string;
}) {
  const label = formatBallChipLabel(ball);
  const accessible = describeBallOutcome(ball);

  const isFour = !ball.isWicket && ball.extraType === null && ball.batRuns === 4;
  const isSix = !ball.isWicket && ball.extraType === null && ball.batRuns === 6;
  const isDot = !ball.isWicket && ball.extraType === null && ball.runs === 0;
  const isIllegal = !ball.isLegal;

  const toneClass = ball.isWicket
    ? "border-transparent bg-[var(--kb-live)] text-[var(--kb-on-pitch)] kb-animate-wicket"
    : isFour
      ? "border-transparent bg-[var(--kb-pitch)] text-[var(--kb-on-pitch)]"
      : isSix
        ? "border-transparent bg-[var(--kb-marker)] text-[var(--kb-pitch)]"
        : isDot
          ? "border-[var(--kb-control)] bg-[var(--kb-paper)] text-[var(--kb-secondary)]"
          : "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink)]";

  return (
    <span
      role="img"
      aria-label={accessible}
      className={cn(
        "kb-tabular inline-flex h-8 items-center justify-center rounded-full border text-xs font-bold",
        isIllegal || label.length > 2 ? "min-w-[32px] px-2.5" : "w-8",
        toneClass,
        highlightLatest && (isFour || isSix) && "kb-animate-boundary",
        highlightLatest && "ring-2 ring-[var(--kb-ink)]/20 ring-offset-1",
        className,
      )}
    >
      <span aria-hidden="true">{label}</span>
    </span>
  );
}

export function OverLabel({
  overNumber,
  isCurrent = false,
  totalRuns,
  className,
}: {
  overNumber: number;
  isCurrent?: boolean;
  totalRuns?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 py-1",
        isCurrent
          ? "border-l-[3px] border-l-[var(--kb-marker)] pl-2.5"
          : "border-t border-[var(--kb-rule)] pt-2",
        className,
      )}
    >
      <span className="kb-type-label text-[var(--kb-ink)]">Over {overNumber}</span>
      {totalRuns !== undefined ? (
        <span className="kb-tabular text-xs font-semibold text-[var(--kb-secondary)]">
          {totalRuns} {totalRuns === 1 ? "run" : "runs"}
        </span>
      ) : null}
    </div>
  );
}

export function OverStrip({
  overNumber,
  balls,
  totalRuns,
  isCurrent = true,
  className,
}: {
  overNumber: number;
  balls: BallChipItem[];
  totalRuns?: number;
  isCurrent?: boolean;
  className?: string;
}) {
  const computedTotal = totalRuns ?? balls.reduce((sum, b) => sum + b.runs, 0);

  return (
    <section
      aria-label={`Over ${overNumber} deliveries`}
      className={cn("border-b border-[var(--kb-rule)] py-3", className)}
    >
      <OverLabel overNumber={overNumber} isCurrent={isCurrent} totalRuns={computedTotal} />
      {balls.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--kb-secondary)]">
          No deliveries bowled in this over yet.
        </p>
      ) : (
        <ul className="mt-2 flex flex-wrap items-center gap-1.5">
          {balls.map((ball, idx) => (
            <li key={ball.seq} className="inline-flex">
              <BallChip ball={ball} highlightLatest={idx === balls.length - 1} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export interface BatterRowProps {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number | null;
  onStrike?: boolean;
  dismissalText?: string | null;
  className?: string;
}

export function BatterRow({
  name,
  runs,
  balls,
  fours,
  sixes,
  strikeRate,
  onStrike = false,
  dismissalText,
  className,
}: BatterRowProps) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b border-[var(--kb-rule)] py-2.5",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[var(--kb-ink)] break-words">{name}</span>
          {onStrike ? (
            <span className="rounded-[2px] bg-[var(--kb-wash)] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--kb-pitch)]">
              On strike
            </span>
          ) : null}
        </div>
        {dismissalText ? (
          <p className="mt-0.5 text-xs text-[var(--kb-secondary)]">{dismissalText}</p>
        ) : null}
      </div>

      <div className="kb-tabular flex shrink-0 items-baseline gap-3 text-right text-sm">
        <span className="font-bold text-[var(--kb-ink)]">
          {runs} <span className="font-normal text-[var(--kb-secondary)]">({balls})</span>
        </span>
        <span className="hidden text-xs text-[var(--kb-secondary)] sm:inline">
          4s: {fours} · 6s: {sixes}
        </span>
        <span className="w-12 text-xs text-[var(--kb-secondary)]">
          SR {formatNullableRate(strikeRate)}
        </span>
      </div>
    </div>
  );
}

export interface BowlerRowProps {
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number | null;
  isCurrent?: boolean;
  className?: string;
}

export function BowlerRow({
  name,
  overs,
  maidens,
  runs,
  wickets,
  economy,
  isCurrent = true,
  className,
}: BowlerRowProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b border-[var(--kb-rule)] py-2.5",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[var(--kb-ink)] break-words">{name}</span>
          {isCurrent ? (
            <span className="rounded-[2px] border border-[var(--kb-rule)] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--kb-secondary)]">
              Bowling
            </span>
          ) : null}
        </div>
      </div>

      <div className="kb-tabular flex shrink-0 items-baseline gap-3 text-right text-sm">
        <span className="font-bold text-[var(--kb-ink)]">
          {wickets}-{runs} <span className="font-normal text-[var(--kb-secondary)]">({overs})</span>
        </span>
        <span className="hidden text-xs text-[var(--kb-secondary)] sm:inline">M: {maidens}</span>
        <span className="w-14 text-xs text-[var(--kb-secondary)]">
          Econ {formatNullableRate(economy)}
        </span>
      </div>
    </div>
  );
}

export function PlayerLedger({
  batters,
  bowler,
  className,
}: {
  batters: BatterRowProps[];
  bowler: BowlerRowProps | null;
  className?: string;
}) {
  return (
    <section aria-label="Active batters and bowler" className={cn("space-y-0", className)}>
      {batters.map((batter) => (
        <BatterRow key={batter.name} {...batter} />
      ))}
      {bowler ? <BowlerRow {...bowler} /> : null}
    </section>
  );
}

export function WicketIndicator({
  batter,
  dismissalText,
  scoreAtWicket,
  overs,
  className,
}: {
  batter: string;
  dismissalText: string;
  scoreAtWicket: string;
  overs: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2.5 border-l-4 border-l-[var(--kb-live)] bg-[var(--kb-alert-wash)] px-3.5 py-2.5 text-sm",
        className,
      )}
    >
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--kb-live)] text-xs font-bold text-[var(--kb-on-pitch)]">
        W
      </span>
      <div className="min-w-0">
        <p className="font-bold text-[var(--kb-ink)]">
          Wicket · {batter}{" "}
          <span className="kb-tabular font-normal text-[var(--kb-secondary)]">
            ({scoreAtWicket} · {overs} ov)
          </span>
        </p>
        <p className="text-xs text-[var(--kb-ink)]">{dismissalText}</p>
      </div>
    </div>
  );
}
