"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, SectionHeader } from "@krikbuzz/ui";
import {
  adminApi,
  type AdminAuditLogItem,
  type AdminMatchInspection,
} from "@/features/admin/admin.api";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminSimulatorPage() {
  const [match, setMatch] = useState<AdminMatchInspection | null>(null);
  const [logs, setLogs] = useState<AdminAuditLogItem[]>([]);
  const [reason, setReason] = useState("Authorized single-step verification");
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [m, l] = await Promise.all([adminApi.getMatch("demo"), adminApi.getAuditLogs()]);
      setMatch(m);
      setLogs(l);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load simulator state.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleStep = async () => {
    if (!match || busy) return;
    setBusy(true);
    setError(null);
    setResultMsg(null);
    try {
      const commandId = `step-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await adminApi.stepSimulator({
        matchId: "demo",
        commandId,
        expectedCycleId: match.cycleId,
        expectedSeq: match.lastSeq,
        reason,
      });
      setResultMsg(
        `Committed delivery #${res.detail.resultingSeq} (from #${res.detail.previousSeq}).`,
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Single-step failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell title="Audited Simulator Control">
      <section className="space-y-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
        <SectionHeader
          title="Advance One Delivery Attempt"
          subtitle={
            match ? `Current Cycle ${match.cycleId} · Current Seq #${match.lastSeq}` : "Loading…"
          }
          accentRule
        />
        <label className="block space-y-1 text-xs font-medium">
          <span>Audit Reason</span>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 py-2 text-sm"
          />
        </label>
        <Button variant="primary" disabled={busy || !match} onClick={() => void handleStep()}>
          {busy ? "Advancing…" : "Advance one delivery"}
        </Button>
        {resultMsg ? (
          <p role="status" className="text-xs font-semibold text-[var(--kb-pitch)]">
            {resultMsg}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-[var(--kb-live)]">
            {error}
          </p>
        ) : null}
      </section>

      <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
        <SectionHeader title="Administrative Audit Trail" accentRule />
        <ul className="divide-y divide-[var(--kb-rule)] text-xs">
          {logs.slice(0, 15).map((log) => (
            <li key={log.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <strong>{log.action}</strong> on <code>{log.target}</code> by {log.actorName}
              </span>
              <span className="font-mono text-[var(--kb-secondary)]">
                {new Date(log.createdAt).toLocaleTimeString()}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
