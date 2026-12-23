import * as React from "react";
import { Mic, Send, Square, Volume2 } from "lucide-react";
import { Avatar, Badge } from "../primitives/feedback";
import { Button } from "../primitives/button";
import { Input, Textarea } from "../primitives/input";
import { cn } from "../utilities/cn";
import { formatNullableRate } from "../utilities/cricket-a11y";

export function ChatMessage({
  authorName,
  authorAvatar,
  text,
  timeLabel,
  pending = false,
  removed = false,
  className,
}: {
  authorName: string;
  authorAvatar?: string | null;
  text: string;
  timeLabel: string;
  pending?: boolean;
  removed?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 border-b border-[var(--kb-rule)] py-2.5",
        pending && "opacity-75",
        className,
      )}
    >
      <Avatar name={authorName} src={authorAvatar} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-sm font-semibold text-[var(--kb-ink)]">{authorName}</span>
          <span className="text-xs text-[var(--kb-secondary)]">{timeLabel}</span>
          {pending ? <Badge tone="neutral">Sending…</Badge> : null}
        </div>
        <p
          className={cn(
            "mt-0.5 text-sm break-words",
            removed ? "italic text-[var(--kb-secondary)]" : "text-[var(--kb-ink)]",
          )}
        >
          {removed ? "Message removed" : text}
        </p>
      </div>
    </div>
  );
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  disabled = false,
  sending = false,
  error,
  retryAfterSeconds,
  maxLength = 500,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  sending?: boolean;
  error?: string | null;
  retryAfterSeconds?: number | null;
  maxLength?: number;
  className?: string;
}) {
  const remaining = maxLength - value.length;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={cn("space-y-2 border-t border-[var(--kb-rule)] pt-3", className)}
    >
      <label htmlFor="chat-composer-input" className="sr-only">
        Fan chat message
      </label>
      <Textarea
        id="chat-composer-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        disabled={disabled || sending}
        hasError={Boolean(error)}
        placeholder="Comment on the match (1–500 characters)…"
        className="min-h-[72px]"
      />
      {error ? (
        <p role="alert" className="text-xs font-semibold text-[var(--kb-live)]">
          {error}
          {retryAfterSeconds ? ` Try again in ${retryAfterSeconds}s.` : ""}
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <span className="kb-tabular text-xs text-[var(--kb-secondary)]">
          {remaining} characters left
        </span>
        <Button
          type="submit"
          variant="primary"
          disabled={disabled || value.trim().length === 0}
          loading={sending}
          loadingLabel="Sending…"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Send</span>
        </Button>
      </div>
    </form>
  );
}

export function VoiceButton({
  listening = false,
  supported = true,
  onClick,
  disabled = false,
}: {
  listening?: boolean;
  supported?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      variant={listening ? "danger" : "secondary"}
      onClick={onClick}
      disabled={disabled || !supported}
      aria-label={listening ? "Stop voice input" : "Start voice question"}
      disabledReason={!supported ? "Speech recognition is unavailable in this browser" : undefined}
      className="px-3"
    >
      {listening ? (
        <>
          <Square className="h-4 w-4" aria-hidden="true" />
          <span>Stop</span>
        </>
      ) : (
        <>
          <Mic className="h-4 w-4" aria-hidden="true" />
          <span>Voice</span>
        </>
      )}
    </Button>
  );
}

export function AskInput({
  value,
  onChange,
  onSubmit,
  onVoiceClick,
  listening = false,
  voiceSupported = true,
  submitting = false,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onVoiceClick?: () => void;
  listening?: boolean;
  voiceSupported?: boolean;
  submitting?: boolean;
  className?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={cn("space-y-2", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="ask-match-input"
          className="text-xs font-bold uppercase tracking-wide text-[var(--kb-secondary)]"
        >
          Private Ask the Match
        </label>
        <Badge tone="neutral">Private</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="ask-match-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={500}
          placeholder="Ask about top scorer, run rate, wickets…"
          className="min-w-[200px] flex-1"
        />
        <VoiceButton listening={listening} supported={voiceSupported} onClick={onVoiceClick} />
        <Button
          type="submit"
          variant="primary"
          disabled={value.trim().length === 0}
          loading={submitting}
          loadingLabel="Checking…"
        >
          Ask
        </Button>
      </div>
    </form>
  );
}

export function InsightSummary({
  innings,
  status,
  paragraph,
  highlights,
  onSpeak,
  className,
}: {
  innings: number;
  status: "pending" | "ready";
  paragraph: string | null;
  highlights: Array<{ text: string; ballSeqs: number[] }>;
  onSpeak?: () => void;
  className?: string;
}) {
  return (
    <section
      aria-label={`Innings ${innings} summary`}
      className={cn("space-y-3 border-y border-[var(--kb-rule)] py-4", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="kb-type-section text-[var(--kb-ink)]">Innings {innings} Summary</h3>
        <div className="flex items-center gap-2">
          {onSpeak ? (
            <Button variant="secondary" onClick={onSpeak} aria-label="Listen to innings summary">
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Listen</span>
            </Button>
          ) : null}
          <Badge tone={status === "ready" ? "wash" : "neutral"}>
            {status === "ready" ? "Verified" : "Pending"}
          </Badge>
        </div>
      </div>

      {status === "pending" || !paragraph ? (
        <p className="text-sm text-[var(--kb-secondary)]">
          Summary is pending innings completion and factual validation.
        </p>
      ) : (
        <>
          <p className="kb-type-commentary max-w-[65ch] text-[var(--kb-ink)]">{paragraph}</p>
          <ol className="space-y-1.5 pl-5 text-sm list-decimal text-[var(--kb-ink)]">
            {highlights.map((h, i) => (
              <li key={i}>
                <span>{h.text}</span>{" "}
                <span className="kb-tabular text-xs text-[var(--kb-link)]">
                  (Seq {h.ballSeqs.join(", ")})
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

export interface StatColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (row: T) => React.ReactNode;
}

export function StatTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  className,
}: {
  caption: string;
  columns: StatColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={cn("w-full overflow-x-auto border-y border-[var(--kb-rule)]", className)}
    >
      <table className="w-full min-w-[460px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-[var(--kb-z-sticky-table)] border-b border-[var(--kb-rule)] bg-[var(--kb-paper)]">
          <tr>
            {columns.map((col, idx) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--kb-secondary)]",
                  col.align === "right" ? "text-right" : "text-left",
                  idx === 0 && "sticky left-0 bg-[var(--kb-paper)]",
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--kb-rule)]">
          {rows.map((row, idx) => (
            <tr key={rowKey(row, idx)} className="bg-[var(--kb-sheet)]">
              {columns.map((col, colIdx) => (
                <td
                  key={col.key}
                  className={cn(
                    "px-3 py-2.5 text-[var(--kb-ink)]",
                    col.align === "right" ? "kb-tabular text-right" : "text-left",
                    colIdx === 0 && "sticky left-0 bg-[var(--kb-sheet)] font-semibold",
                  )}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface ScorecardBatter {
  player: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number | null;
  dismissalText?: string | null;
}

export interface ScorecardBowler {
  player: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number | null;
}

export function ScorecardTable({
  team,
  batting,
  bowling,
  className,
}: {
  team: string;
  batting: ScorecardBatter[];
  bowling: ScorecardBowler[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      <StatTable
        caption={`${team} batting scorecard`}
        rows={batting}
        rowKey={(b) => b.player}
        columns={[
          {
            key: "batter",
            header: "Batter",
            render: (b) => (
              <div>
                <div>{b.player}</div>
                {b.dismissalText ? (
                  <div className="text-xs font-normal text-[var(--kb-secondary)]">
                    {b.dismissalText}
                  </div>
                ) : null}
              </div>
            ),
          },
          { key: "r", header: "R", align: "right", render: (b) => <strong>{b.runs}</strong> },
          { key: "b", header: "B", align: "right", render: (b) => b.balls },
          { key: "4s", header: "4s", align: "right", render: (b) => b.fours },
          { key: "6s", header: "6s", align: "right", render: (b) => b.sixes },
          {
            key: "sr",
            header: "SR",
            align: "right",
            render: (b) => formatNullableRate(b.strikeRate),
          },
        ]}
      />

      {bowling.length > 0 ? (
        <StatTable
          caption={`${team} bowling figures`}
          rows={bowling}
          rowKey={(b) => b.player}
          columns={[
            { key: "bowler", header: "Bowler", render: (b) => b.player },
            { key: "o", header: "O", align: "right", render: (b) => b.overs },
            { key: "m", header: "M", align: "right", render: (b) => b.maidens },
            { key: "r", header: "R", align: "right", render: (b) => b.runs },
            { key: "w", header: "W", align: "right", render: (b) => <strong>{b.wickets}</strong> },
            {
              key: "econ",
              header: "Econ",
              align: "right",
              render: (b) => formatNullableRate(b.economy),
            },
          ]}
        />
      ) : null}
    </div>
  );
}
