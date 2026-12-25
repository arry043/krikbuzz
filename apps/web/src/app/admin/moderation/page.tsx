"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, SectionHeader } from "@krikbuzz/ui";
import { adminApi, type AdminReportItem } from "@/features/admin/admin.api";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminModerationPage() {
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await adminApi.getReports();
      setReports(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load reports.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, action: "resolve" | "dismiss" | "remove_message") => {
    try {
      await adminApi.resolveReport(id, action, `Admin ${action}`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    }
  };

  return (
    <AdminShell title="Moderation Report Queue">
      {error ? (
        <p role="alert" className="text-sm text-[var(--kb-live)]">
          {error}
        </p>
      ) : null}
      <section className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
        <SectionHeader title="Reported Chat Messages" accentRule />
        {reports.length === 0 ? (
          <p className="text-sm text-[var(--kb-secondary)]">No moderation reports found.</p>
        ) : (
          <ul className="divide-y divide-[var(--kb-rule)]">
            {reports.map((r) => (
              <li key={r.id} className="space-y-2 py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold">
                    {r.reportedUser.name} ({r.category}) · Status: {r.decision}
                  </span>
                  <span className="font-mono text-xs text-[var(--kb-secondary)]">
                    {new Date(r.createdAt).toLocaleString()}
                  </span>
                </div>
                {r.message ? (
                  <p className="rounded bg-[var(--kb-paper)] p-2 text-xs">
                    {r.message.removedAt ? "[Message removed]" : r.message.text}
                  </p>
                ) : null}
                {r.decision === "reported" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => void act(r.id, "dismiss")}
                      className="min-h-[32px] px-3 text-xs"
                    >
                      Dismiss
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void act(r.id, "resolve")}
                      className="min-h-[32px] px-3 text-xs"
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => void act(r.id, "remove_message")}
                      className="min-h-[32px] px-3 text-xs"
                    >
                      Remove message
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
