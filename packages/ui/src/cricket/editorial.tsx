import * as React from "react";
import type { PredictionBucket, PredictionStatus } from "@krikbuzz/contracts";
import { Check, Lock, Sparkles } from "lucide-react";
import { Button } from "../primitives/button";
import { Badge } from "../primitives/feedback";
import { RadioGroup, RadioGroupItem } from "../primitives/form-controls";
import { cn } from "../utilities/cn";
import { formatBucketDisplay } from "../utilities/cricket-a11y";
import { BallChip, type BallChipItem } from "./ledger";

export interface CommentaryItemProps {
  ballSeq: number;
  oversLabel: string;
  ball: BallChipItem;
  line: string;
  aiStatus: "pending" | "ready";
  isLatest?: boolean;
  className?: string;
}

export function CommentaryItem({
  ballSeq,
  oversLabel,
  ball,
  line,
  aiStatus,
  isLatest = false,
  className,
}: CommentaryItemProps) {
  return (
    <li
      data-ball-seq={ballSeq}
      className={cn("relative flex gap-3 border-b border-[var(--kb-rule)] py-3.5", className)}
    >
      <div className="flex w-[52px] shrink-0 flex-col items-start gap-1">
        <span className="kb-tabular text-sm font-bold text-[var(--kb-ink)]">{oversLabel}</span>
        <BallChip ball={ball} highlightLatest={isLatest} />
      </div>

      <div className="flex flex-col items-center pt-1.5" aria-hidden="true">
        <span
          className={cn(
            "h-2.5 w-2.5 rounded-full border",
            isLatest
              ? "border-transparent bg-[var(--kb-live)]"
              : "border-[var(--kb-control)] bg-[var(--kb-paper)]",
          )}
        />
        <span className="mt-1 w-px flex-1 bg-[var(--kb-rule)]" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <p className={cn("kb-type-commentary text-[var(--kb-ink)]", isLatest && "font-semibold")}>
          {line}
        </p>
        <div className="flex items-center gap-2 text-xs text-[var(--kb-secondary)]">
          <span className="kb-tabular">Seq #{ballSeq}</span>
          {aiStatus === "ready" ? (
            <Badge tone="wash" className="normal-case">
              AI commentary
            </Badge>
          ) : (
            <span>Factual summary · AI pending</span>
          )}
        </div>
      </div>
    </li>
  );
}

export function OverSummary({
  overNumber,
  runs,
  wickets,
  scoreAfterOver,
  className,
}: {
  overNumber: number;
  runs: number;
  wickets: number;
  scoreAfterOver: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-y border-[var(--kb-ink)]/20 bg-[var(--kb-sheet)] px-3 py-2 text-xs font-semibold text-[var(--kb-ink)]",
        className,
      )}
    >
      <span className="kb-type-label">End of over {overNumber}</span>
      <span className="kb-tabular">
        {runs} runs · {wickets} {wickets === 1 ? "wicket" : "wickets"} · {scoreAfterOver}
      </span>
    </div>
  );
}

export function CommentaryTimeline({
  items,
  emptyMessage = "No commentary entries yet.",
  className,
}: {
  items: CommentaryItemProps[];
  emptyMessage?: string;
  className?: string;
}) {
  if (items.length === 0) {
    return <p className="py-6 text-sm text-[var(--kb-secondary)]">{emptyMessage}</p>;
  }

  return (
    <ol aria-label="Ball-by-ball commentary" className={cn("divide-y-0", className)}>
      {items.map((item, idx) => (
        <CommentaryItem key={item.ballSeq} {...item} isLatest={idx === 0 || item.isLatest} />
      ))}
    </ol>
  );
}

export function PredictionBucketButton({
  bucket,
  disabled,
}: {
  bucket: PredictionBucket;
  disabled?: boolean;
}) {
  return (
    <RadioGroupItem value={bucket} disabled={disabled} className="w-full">
      <span>{formatBucketDisplay(bucket)} runs</span>
    </RadioGroupItem>
  );
}

export function PredictionReceipt({
  innings,
  over,
  bucket,
  status,
  points,
  actualRuns,
  className,
}: {
  innings: number;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  points: number | null;
  actualRuns?: number | null;
  className?: string;
}) {
  const toneClass =
    status === "settled" && points === 10
      ? "border-l-4 border-l-[var(--kb-pitch)] bg-[var(--kb-wash)]"
      : status === "settled" && points === 3
        ? "border-l-4 border-l-[var(--kb-marker)] bg-[var(--kb-sheet)] border border-[var(--kb-rule)]"
        : status === "settled"
          ? "border-l-4 border-l-[var(--kb-live)] bg-[var(--kb-alert-wash)]"
          : "border border-[var(--kb-rule)] bg-[var(--kb-sheet)]";

  let statusLabel = "Locked · Waiting for over completion";
  if (status === "settled") {
    if (points === 10) statusLabel = "Exact pick · +10 pts";
    else if (points === 3) statusLabel = "Adjacent pick · +3 pts";
    else statusLabel = "Missed · +0 pts";
  } else if (status === "void") {
    statusLabel = "Over incomplete · No points awarded";
  }

  return (
    <div className={cn("rounded-[6px] p-3.5 text-sm", toneClass, className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[var(--kb-ink)]">
          Innings {innings} · Over {over} · Pick {formatBucketDisplay(bucket)}
        </span>
        {status === "pending" ? (
          <Badge tone="neutral">Pending</Badge>
        ) : status === "void" ? (
          <Badge tone="neutral">Void</Badge>
        ) : points === 10 ? (
          <Badge tone="pitch">+10</Badge>
        ) : points === 3 ? (
          <Badge tone="amber">+3</Badge>
        ) : (
          <Badge tone="live">+0</Badge>
        )}
      </div>
      <p className="mt-1 text-xs font-medium text-[var(--kb-secondary)]">
        {statusLabel}
        {actualRuns !== null && actualRuns !== undefined ? ` (Actual: ${actualRuns} runs)` : ""}
      </p>
    </div>
  );
}

export interface PredictionPanelProps {
  innings: number;
  over: number;
  windowStatus: "open" | "locked" | "closed";
  selectedBucket: PredictionBucket | null;
  onSelectBucket?: (bucket: PredictionBucket) => void;
  onSubmit?: () => void;
  submitting?: boolean;
  receipt?: {
    bucket: PredictionBucket;
    status: PredictionStatus;
    points: number | null;
    actualRuns?: number | null;
  } | null;
  isGuest?: boolean;
  onSignInClick?: () => void;
  headingAs?: "h2" | "h3";
  className?: string;
}

const BUCKETS: PredictionBucket[] = ["0-5", "6-10", "11+"];

export function PredictionPanel({
  innings,
  over,
  windowStatus,
  selectedBucket,
  onSelectBucket,
  onSubmit,
  submitting = false,
  receipt,
  isGuest = false,
  onSignInClick,
  headingAs = "h2",
  className,
}: PredictionPanelProps) {
  const lockedOrClosed = windowStatus !== "open" || Boolean(receipt) || submitting;
  const Heading = headingAs;

  return (
    <section
      aria-label={`Predict over ${over}`}
      className={cn(
        "border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 sm:rounded-[6px] sm:border",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="kb-type-label text-[var(--kb-amber-ink)]">Next-over prediction</p>
          <Heading className="mt-1 text-base font-bold text-[var(--kb-ink)]">
            How many runs in over {over}?
          </Heading>
        </div>
        {windowStatus === "locked" ? (
          <Badge tone="amber">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Over started
          </Badge>
        ) : windowStatus === "closed" ? (
          <Badge tone="neutral">Closed</Badge>
        ) : (
          <Badge tone="wash">Innings {innings}</Badge>
        )}
      </div>

      <p className="mt-1 text-xs text-[var(--kb-secondary)]">
        Exact +10 · Adjacent +3 · Other +0. Locks on the first delivery (including wides).
      </p>

      {receipt ? (
        <div className="mt-3">
          <PredictionReceipt
            innings={innings}
            over={over}
            bucket={receipt.bucket}
            status={receipt.status}
            points={receipt.points}
            actualRuns={receipt.actualRuns}
          />
        </div>
      ) : (
        <fieldset className="mt-3 space-y-3" disabled={lockedOrClosed}>
          <legend className="sr-only">How many runs in over {over}?</legend>
          <RadioGroup
            value={selectedBucket ?? ""}
            onValueChange={(v) => onSelectBucket?.(v as PredictionBucket)}
            className="grid grid-cols-3 gap-2"
          >
            {BUCKETS.map((bucket) => (
              <PredictionBucketButton key={bucket} bucket={bucket} disabled={lockedOrClosed} />
            ))}
          </RadioGroup>

          {isGuest ? (
            <Button variant="secondary" onClick={onSignInClick} className="w-full">
              Sign in to predict
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={!selectedBucket || windowStatus !== "open"}
              loading={submitting}
              loadingLabel="Saving pick…"
              onClick={onSubmit}
              className="w-full"
            >
              {selectedBucket
                ? `Confirm ${formatBucketDisplay(selectedBucket)} runs`
                : "Select a range to confirm"}
            </Button>
          )}
        </fieldset>
      )}
    </section>
  );
}

export function RankIndicator({ rank, delta }: { rank: number; delta?: number }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span
        className={cn(
          "kb-tabular font-bold",
          rank <= 3 ? "text-xl text-[var(--kb-pitch)]" : "text-sm text-[var(--kb-ink)]",
        )}
      >
        #{rank}
      </span>
      {delta && delta !== 0 ? (
        <span
          className={cn(
            "text-xs font-semibold",
            delta > 0 ? "text-[var(--kb-pitch)]" : "text-[var(--kb-live)]",
          )}
        >
          {delta > 0 ? `Up ${delta}` : `Down ${Math.abs(delta)}`}
        </span>
      ) : null}
    </div>
  );
}

export function LeaderboardRow({
  rank,
  name,
  points,
  exact,
  streak,
  isCurrentUser = false,
  delta,
  className,
}: {
  rank: number;
  name: string;
  points: number;
  exact: number;
  streak: number;
  isCurrentUser?: boolean;
  delta?: number;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-3 border-b border-[var(--kb-rule)] px-3 py-2.5",
        isCurrentUser && "bg-[var(--kb-wash)]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <RankIndicator rank={rank} delta={delta} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--kb-ink)]">
            {name}{" "}
            {isCurrentUser ? (
              <span className="ml-1 text-xs font-bold text-[var(--kb-pitch)]">(You)</span>
            ) : null}
          </p>
          <p className="kb-tabular text-xs text-[var(--kb-secondary)]">
            {exact} exact · {streak} streak
          </p>
        </div>
      </div>

      <span className="kb-tabular shrink-0 text-base font-bold text-[var(--kb-ink)]">
        {points} pts
      </span>
    </li>
  );
}

export function InsightHighlightBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--kb-pitch)]">
      <Check className="h-3.5 w-3.5" aria-hidden="true" />
      <Sparkles className="sr-only" aria-hidden="true" />
      Verified
    </span>
  );
}
