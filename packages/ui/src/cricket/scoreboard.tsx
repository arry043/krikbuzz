import * as React from "react";
import { WifiOff } from "lucide-react";
import { cn } from "../utilities/cn";
import { formatNullableRate } from "../utilities/cricket-a11y";

export type LiveFeedStatus =
  | "live"
  | "connecting"
  | "catching_up"
  | "reconnecting"
  | "delayed"
  | "offline"
  | "replay"
  | "idle";

export interface LiveLampProps {
  state: LiveFeedStatus;
  reducedMotion?: boolean;
  dataSaver?: boolean;
  className?: string;
}

/**
 * Single permitted glow on the pitch band (DESIGN.md V2.0).
 * Glow is disabled automatically when offline, reconnecting, delayed, replay,
 * reduced motion, or data saver is active.
 */
export function LiveLamp({
  state,
  reducedMotion = false,
  dataSaver = false,
  className,
}: LiveLampProps) {
  const lampState =
    state === "live" && !reducedMotion && !dataSaver
      ? "live"
      : state === "offline"
        ? "offline"
        : "inactive";

  return (
    <span
      aria-hidden="true"
      data-state={lampState}
      className={cn("live-lamp shrink-0", className)}
    />
  );
}

export interface ConnectionIndicatorProps {
  status: LiveFeedStatus;
  savedAtLabel?: string;
  replayLabel?: string;
  reducedMotion?: boolean;
  dataSaver?: boolean;
  onPitch?: boolean;
  className?: string;
}

export function ConnectionIndicator({
  status,
  savedAtLabel,
  replayLabel,
  reducedMotion,
  dataSaver,
  onPitch = false,
  className,
}: ConnectionIndicatorProps) {
  let label = "Connected";
  if (status === "live") label = "Live";
  else if (status === "connecting") label = "Connecting…";
  else if (status === "catching_up") label = "Catching up…";
  else if (status === "reconnecting") label = "Reconnecting…";
  else if (status === "delayed") label = "Feed delayed";
  else if (status === "offline")
    label = savedAtLabel ? `Offline · Saved at ${savedAtLabel}` : "Offline";
  else if (status === "replay") label = replayLabel ?? "Replay";
  else if (status === "idle") label = "Standby";

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-2 text-xs font-bold tracking-[0.04em] uppercase",
        onPitch ? "text-[var(--kb-on-pitch)]" : "text-[var(--kb-ink)]",
        className,
      )}
    >
      {status === "offline" ? (
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <LiveLamp state={status} reducedMotion={reducedMotion} dataSaver={dataSaver} />
      )}
      <span>{label}</span>
    </span>
  );
}

export function MatchStatus({
  simulated = true,
  statusText,
  className,
}: {
  simulated?: boolean;
  statusText?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-xs font-semibold tracking-[0.04em] text-[var(--kb-on-pitch-muted)]",
        className,
      )}
    >
      {simulated ? "Simulated" : "Official"}
      {statusText ? ` · ${statusText}` : ""}
    </span>
  );
}

export function TeamLabel({
  team,
  shortCode,
  onPitch = false,
  className,
}: {
  team: string;
  shortCode?: string;
  onPitch?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "kb-type-team inline-flex items-baseline gap-2",
        onPitch ? "text-[var(--kb-on-pitch)]" : "text-[var(--kb-ink)]",
        className,
      )}
    >
      <span>{team}</span>
      {shortCode ? (
        <span
          className={cn(
            "text-xs font-bold uppercase tracking-[0.05em]",
            onPitch ? "text-[var(--kb-on-pitch-muted)]" : "text-[var(--kb-secondary)]",
          )}
        >
          {shortCode}
        </span>
      ) : null}
    </span>
  );
}

export function TeamScore({
  runs,
  wickets,
  overs,
  animate = false,
  className,
}: {
  runs: number;
  wickets: number;
  overs: string;
  animate?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline gap-3 sm:gap-4", className)}>
      <span
        className={cn("kb-type-score text-[var(--kb-on-pitch)]", animate && "kb-animate-score")}
      >
        {runs}/{wickets}
      </span>
      <span className="kb-type-over text-[var(--kb-on-pitch-muted)]">({overs} ov)</span>
    </div>
  );
}

export function RunRateDisplay({
  label = "CRR",
  rate,
  onPitch = true,
  className,
}: {
  label?: string;
  rate: number | null;
  onPitch?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "kb-tabular text-sm font-semibold",
        onPitch ? "text-[var(--kb-on-pitch-muted)]" : "text-[var(--kb-secondary)]",
        className,
      )}
    >
      {label}{" "}
      <span className={onPitch ? "text-[var(--kb-on-pitch)]" : "text-[var(--kb-ink)]"}>
        {formatNullableRate(rate)}
      </span>
    </span>
  );
}

export function TargetDisplay({
  target,
  onPitch = true,
  className,
}: {
  target: number;
  onPitch?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "kb-tabular text-sm font-semibold",
        onPitch ? "text-[var(--kb-on-pitch-muted)]" : "text-[var(--kb-secondary)]",
        className,
      )}
    >
      Target{" "}
      <span className={onPitch ? "text-[var(--kb-on-pitch)]" : "text-[var(--kb-ink)]"}>
        {target}
      </span>
    </span>
  );
}

export function ChaseEquation({
  battingTeam,
  runsNeeded,
  ballsRemaining,
  requiredRunRate,
  resultText,
  className,
}: {
  battingTeam: string;
  runsNeeded?: number | null;
  ballsRemaining?: number | null;
  requiredRunRate?: number | null;
  resultText?: string | null;
  className?: string;
}) {
  if (resultText) {
    return (
      <p className={cn("text-sm font-bold text-[var(--kb-on-pitch)]", className)}>{resultText}</p>
    );
  }
  if (
    runsNeeded === null ||
    runsNeeded === undefined ||
    ballsRemaining === null ||
    ballsRemaining === undefined
  ) {
    return null;
  }

  return (
    <p
      className={cn("kb-tabular text-sm font-semibold text-[var(--kb-on-pitch-muted)]", className)}
    >
      {battingTeam} need <span className="text-[var(--kb-on-pitch)]">{runsNeeded}</span> runs from{" "}
      <span className="text-[var(--kb-on-pitch)]">{ballsRemaining}</span> balls
      {requiredRunRate !== null && requiredRunRate !== undefined
        ? ` · RRR ${formatNullableRate(requiredRunRate)}`
        : ""}
    </p>
  );
}

export interface ScoreHeaderProps {
  fixtureTitle: string;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number | null;
  target?: number | null;
  runsNeeded?: number | null;
  ballsRemaining?: number | null;
  requiredRunRate?: number | null;
  resultText?: string | null;
  simulated?: boolean;
  feedStatus: LiveFeedStatus;
  savedAtLabel?: string;
  replayLabel?: string;
  reducedMotion?: boolean;
  dataSaver?: boolean;
  animateScore?: boolean;
  className?: string;
}

/**
 * Uninterrupted Pitch Green scoreboard band (DESIGN.md V2.0).
 */
export function ScoreHeader({
  fixtureTitle,
  battingTeam,
  runs,
  wickets,
  overs,
  runRate,
  target,
  runsNeeded,
  ballsRemaining,
  requiredRunRate,
  resultText,
  simulated = true,
  feedStatus,
  savedAtLabel,
  replayLabel,
  reducedMotion,
  dataSaver,
  animateScore = false,
  className,
}: ScoreHeaderProps) {
  return (
    <section
      aria-label="Match scoreboard"
      className={cn(
        "rounded-none bg-[var(--kb-pitch)] px-4 py-4 text-[var(--kb-on-pitch)] sm:px-6 sm:py-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--kb-on-pitch-muted)]">
          <span>{fixtureTitle}</span>
          <span aria-hidden="true">·</span>
          <MatchStatus simulated={simulated} />
        </div>
        <ConnectionIndicator
          status={feedStatus}
          savedAtLabel={savedAtLabel}
          replayLabel={replayLabel}
          reducedMotion={reducedMotion}
          dataSaver={dataSaver}
          onPitch
        />
      </div>

      <div className="mt-3 space-y-1">
        <TeamLabel team={battingTeam} onPitch />
        <TeamScore runs={runs} wickets={wickets} overs={overs} animate={animateScore} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--kb-pitch-hover)] pt-2.5">
        <RunRateDisplay rate={runRate} onPitch />
        {target !== null && target !== undefined ? <TargetDisplay target={target} onPitch /> : null}
        <ChaseEquation
          battingTeam={battingTeam}
          runsNeeded={runsNeeded}
          ballsRemaining={ballsRemaining}
          requiredRunRate={requiredRunRate}
          resultText={resultText}
        />
      </div>
    </section>
  );
}

export function CompactScoreHeader({
  battingTeam,
  runs,
  wickets,
  overs,
  feedStatus,
  reducedMotion,
  dataSaver,
  className,
}: {
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  feedStatus: LiveFeedStatus;
  reducedMotion?: boolean;
  dataSaver?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-12 items-center justify-between gap-3 bg-[var(--kb-pitch)] px-4 text-[var(--kb-on-pitch)] sm:px-6",
        className,
      )}
    >
      <div className="kb-tabular flex items-baseline gap-2.5 truncate">
        <span className="font-bold">{battingTeam}</span>
        <span className="text-lg font-bold">
          {runs}/{wickets}
        </span>
        <span className="text-sm text-[var(--kb-on-pitch-muted)]">({overs})</span>
      </div>
      <ConnectionIndicator
        status={feedStatus}
        reducedMotion={reducedMotion}
        dataSaver={dataSaver}
        onPitch
      />
    </div>
  );
}
