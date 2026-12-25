"use client";

import { useEffect, useState } from "react";
import { SectionHeader } from "@krikbuzz/ui";
import { adminApi, type AdminMatchInspection } from "@/features/admin/admin.api";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminMatchesPage() {
  const [data, setData] = useState<AdminMatchInspection | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void adminApi
      .getMatch("demo")
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load match."));
  }, []);

  return (
    <AdminShell title="Administrative Match Inspection">
      {error ? (
        <p role="alert" className="text-sm text-[var(--kb-live)]">
          {error}
        </p>
      ) : !data ? (
        <p className="text-sm text-[var(--kb-secondary)]">Loading match state…</p>
      ) : (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--kb-secondary)]">Match</dt>
              <dd className="font-bold">{data.title}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--kb-secondary)]">Cycle / Sequence</dt>
              <dd className="font-mono font-bold">
                Cycle {data.cycleId} · #{data.lastSeq}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--kb-secondary)]">Pending Outbox</dt>
              <dd className="font-mono font-bold">{data.pendingOutboxCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--kb-secondary)]">Next Due At</dt>
              <dd className="font-mono text-xs">{new Date(data.nextDueAt).toLocaleTimeString()}</dd>
            </div>
          </dl>

          <section className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
            <SectionHeader title="Recent Authoritative Deliveries" accentRule />
            <table className="mt-3 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--kb-rule)] text-[var(--kb-secondary)]">
                  <th className="py-1.5 pr-3">Seq</th>
                  <th className="py-1.5 pr-3">Over</th>
                  <th className="py-1.5 pr-3">Runs</th>
                  <th className="py-1.5 pr-3">Legal</th>
                  <th className="py-1.5">Wicket</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--kb-rule)]">
                {data.recentDeliveries.map((d) => (
                  <tr key={d.seq}>
                    <td className="py-1.5 pr-3 font-mono">#{d.seq}</td>
                    <td className="py-1.5 pr-3">
                      {d.innings}.{d.over}.{d.deliveryInOver}
                    </td>
                    <td className="py-1.5 pr-3">
                      {d.runs}
                      {d.extraType ? ` (${d.extraType})` : ""}
                    </td>
                    <td className="py-1.5 pr-3">{d.isLegal ? "Yes" : "No"}</td>
                    <td className="py-1.5">{d.isWicket ? "Wicket" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </AdminShell>
  );
}
