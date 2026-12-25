"use client";

import { useEffect, useState } from "react";
import { SectionHeader, StatusIndicator } from "@krikbuzz/ui";
import { adminApi, type AdminSystemDiagnostics } from "@/features/admin/admin.api";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminSystemPage() {
  const [diag, setDiag] = useState<AdminSystemDiagnostics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .getSystem()
      .then(setDiag)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load diagnostics."));
  }, []);

  return (
    <AdminShell title="Operator System Diagnostics">
      {error ? (
        <p role="alert" className="text-sm text-[var(--kb-live)]">
          {error}
        </p>
      ) : !diag ? (
        <p className="text-sm text-[var(--kb-secondary)]">Measuring dependencies…</p>
      ) : (
        <div className="space-y-6">
          <section className="space-y-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
            <SectionHeader
              title={`Instance: ${diag.instanceId}`}
              subtitle={`Measured at ${new Date(diag.measuredAt).toLocaleTimeString()} · Uptime ${diag.uptimeSeconds}s`}
              accentRule
            />
            <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">PostgreSQL</dt>
                <dd className="mt-1">
                  <StatusIndicator
                    tone={diag.dependencies.postgres.ok ? "positive" : "danger"}
                    label={
                      diag.dependencies.postgres.ok
                        ? `${diag.dependencies.postgres.latencyMs} ms`
                        : "Down"
                    }
                  />
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Redis</dt>
                <dd className="mt-1">
                  <StatusIndicator
                    tone={diag.dependencies.redis.ok ? "positive" : "danger"}
                    label={
                      diag.dependencies.redis.ok
                        ? `${diag.dependencies.redis.latencyMs ?? 0} ms`
                        : "Down"
                    }
                  />
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Outbox Pending</dt>
                <dd className="mt-1 font-mono font-bold">
                  RT: {diag.outbox.realtimePending} · AI: {diag.outbox.aiPending} · Push:{" "}
                  {diag.outbox.pushPending}
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Push Subscriptions</dt>
                <dd className="mt-1 font-mono font-bold">
                  Active: {diag.push.activeSubscriptions} · Disabled:{" "}
                  {diag.push.disabledSubscriptions}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
