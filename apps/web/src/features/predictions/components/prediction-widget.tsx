"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type {
  Prediction,
  PredictionBucket,
  PredictionDistributionResponse,
} from "@krikbuzz/contracts";
import { Badge, Button } from "@krikbuzz/ui";

import { useAuth } from "@/features/auth";
import {
  fetchMyPredictionsApi,
  fetchPredictionDistributionApi,
  submitPredictionApi,
} from "@/features/live-match/api/predictions.api";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";

const BUCKETS: Array<{ value: PredictionBucket; label: string }> = [
  { value: "0-5", label: "0–5" },
  { value: "6-10", label: "6–10" },
  { value: "11+", label: "11+" },
];

export function PredictionWidget({ matchId }: { matchId: string }) {
  const match = useLiveMatchStore((s) => s.match);
  const predictionVersion = useLiveMatchStore((s) => s.predictionVersion);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);
  const { isAuthenticated, accessToken } = useAuth();

  const windowInfo = match?.predictionWindow ?? null;
  const targetCycleId = match?.cycleId;
  const targetInnings = windowInfo?.innings;
  const targetOver = windowInfo?.over;

  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Prediction | null>(null);
  const [distribution, setDistribution] = useState<PredictionDistributionResponse | null>(null);

  const loadReceiptAndDistribution = useCallback(
    async (signal?: AbortSignal) => {
      if (!targetCycleId || !targetInnings || !targetOver) return;
      if (isAuthenticated && accessToken) {
        try {
          const myRes = await fetchMyPredictionsApi(
            matchId,
            accessToken,
            { cycleId: targetCycleId, innings: targetInnings, limit: 25 },
            signal,
          );
          const found =
            myRes.predictions.find(
              (p) =>
                p.cycleId === targetCycleId && p.innings === targetInnings && p.over === targetOver,
            ) ?? null;
          setReceipt(found);
          if (found || windowInfo?.status !== "open") {
            const dist = await fetchPredictionDistributionApi(
              matchId,
              { cycleId: targetCycleId, innings: targetInnings, over: targetOver },
              accessToken,
              signal,
            ).catch(() => null);
            setDistribution(dist);
          } else {
            setDistribution(null);
          }
        } catch {
          // Ignore transient fetch errors
        }
      } else {
        setReceipt(null);
        if (windowInfo && windowInfo.status !== "open") {
          const dist = await fetchPredictionDistributionApi(
            matchId,
            { cycleId: targetCycleId, innings: targetInnings, over: targetOver },
            null,
            signal,
          ).catch(() => null);
          setDistribution(dist);
        } else {
          setDistribution(null);
        }
      }
    },
    [matchId, targetCycleId, targetInnings, targetOver, windowInfo, isAuthenticated, accessToken],
  );

  // Reset pending choice when window moves to a new over
  useEffect(() => {
    setSelectedBucket(null);
    setErrorMsg(null);
  }, [targetCycleId, targetInnings, targetOver]);

  useEffect(() => {
    const controller = new AbortController();
    void loadReceiptAndDistribution(controller.signal);
    return () => controller.abort();
  }, [loadReceiptAndDistribution, predictionVersion]);

  const handleConfirm = async () => {
    if (!selectedBucket || !targetInnings || !targetOver || !accessToken || submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await submitPredictionApi(
        matchId,
        {
          innings: targetInnings,
          over: targetOver,
          bucket: selectedBucket,
          cycleId: targetCycleId,
        },
        accessToken,
      );
      setReceipt(created);
      void loadReceiptAndDistribution();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to save prediction.");
      void loadReceiptAndDistribution();
    } finally {
      setSubmitting(false);
    }
  };

  if (!match) {
    return null;
  }

  return (
    <section
      aria-label="Predict the next over"
      className="rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-3 w-1 bg-[var(--kb-marker)]" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--kb-ink)]">
            Predict the Next Over
          </h2>
        </div>
        {windowInfo ? (
          <Badge tone={windowInfo.status === "open" ? "neutral" : "live"}>
            {windowInfo.status === "open" ? `Over ${windowInfo.over}` : "Locked"}
          </Badge>
        ) : null}
      </div>

      {!windowInfo ? (
        <p className="text-sm text-[var(--kb-ink-secondary)]">
          No upcoming over window open right now. Waiting for next innings or cycle.
        </p>
      ) : (
        <>
          <p className="text-sm font-medium text-[var(--kb-ink)]">
            How many runs will <strong>{match.battingTeam}</strong> score in{" "}
            <strong>
              Innings {windowInfo.innings}, Over {windowInfo.over}
            </strong>
            ?
          </p>
          <p className="text-xs text-[var(--kb-ink-secondary)]">
            Exact +10 · Adjacent +3 · Other +0 · Locks on first delivery.
          </p>

          {receipt ? (
            <div className="rounded-[var(--kb-radius-sm)] border border-[var(--kb-pitch)] bg-[var(--kb-wash)] p-3 space-y-1">
              <p className="text-sm font-semibold text-[var(--kb-pitch)]">
                Your pick: {receipt.bucket} runs
              </p>
              <p className="text-xs text-[var(--kb-ink-secondary)]">
                {receipt.status === "pending"
                  ? `Innings ${receipt.innings}, Over ${receipt.over} · Pending result`
                  : receipt.status === "void"
                    ? "Over incomplete. No points awarded."
                    : receipt.points === 10
                      ? "Spot on! +10 points"
                      : receipt.points === 3
                        ? "Close! +3 points"
                        : "Settled · +0 points"}
              </p>
            </div>
          ) : windowInfo.status !== "open" ? (
            <div className="rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] p-3 text-xs font-medium text-[var(--kb-ink-secondary)]">
              Over started — predictions locked for Over {windowInfo.over}.
            </div>
          ) : !isAuthenticated ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2" aria-hidden="true">
                {BUCKETS.map((b) => (
                  <div
                    key={b.value}
                    className="rounded-[var(--kb-radius-sm)] border border-[var(--kb-rule)] bg-[var(--kb-paper)] py-2 text-center font-display text-base font-bold text-[var(--kb-ink-secondary)]"
                  >
                    {b.label}
                  </div>
                ))}
              </div>
              <Link
                href={`/login?returnTo=${encodeURIComponent(`/matches/${matchId}/predictions`)}`}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-[var(--kb-radius-sm)] bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-white hover:bg-[var(--kb-pitch-hover)]"
              >
                Sign in to predict
              </Link>
            </div>
          ) : (
            <fieldset className="space-y-3" disabled={submitting || feedStatus === "offline"}>
              <legend className="sr-only">
                Select run bucket for Innings {windowInfo.innings} Over {windowInfo.over}
              </legend>
              <div className="grid grid-cols-3 gap-2" role="radiogroup">
                {BUCKETS.map((b) => {
                  const checked = selectedBucket === b.value;
                  return (
                    <button
                      key={b.value}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      onClick={() => setSelectedBucket(b.value)}
                      className={`min-h-[44px] rounded-[var(--kb-radius-sm)] border px-2 py-2 font-display text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)] ${
                        checked
                          ? "border-[var(--kb-pitch)] bg-[var(--kb-pitch)] text-white"
                          : "border-[var(--kb-rule)] bg-[var(--kb-paper)] text-[var(--kb-ink)] hover:border-[var(--kb-pitch)]"
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>

              {errorMsg ? (
                <p role="alert" className="text-xs font-medium text-[var(--kb-live)]">
                  {errorMsg}
                </p>
              ) : null}

              <Button
                variant="primary"
                className="w-full"
                disabled={!selectedBucket || submitting || feedStatus === "offline"}
                onClick={() => void handleConfirm()}
              >
                {submitting
                  ? "Saving pick…"
                  : selectedBucket
                    ? `Confirm pick: ${selectedBucket}`
                    : "Select a run range"}
              </Button>
            </fieldset>
          )}

          {distribution ? (
            <div className="border-t border-[var(--kb-rule)] pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--kb-ink-secondary)]">
                <span>Crowd Picks (Over {distribution.over})</span>
                <span className="tabular-nums">{distribution.total} votes</span>
              </div>
              {distribution.total === 0 ? (
                <p className="text-xs text-[var(--kb-ink-secondary)]">No predictions yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {BUCKETS.map((b) => {
                    const count = distribution.counts[b.value];
                    const pct = Math.round((count / distribution.total) * 100);
                    return (
                      <div key={b.value} className="space-y-0.5 text-xs">
                        <div className="flex justify-between tabular-nums">
                          <span className="font-medium text-[var(--kb-ink)]">{b.label}</span>
                          <span className="text-[var(--kb-ink-secondary)]">
                            {pct}% ({count})
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--kb-paper)]">
                          <div
                            className="h-full bg-[var(--kb-pitch)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
