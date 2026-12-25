"use client";

import Link from "next/link";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminOverviewPage() {
  const cards = [
    {
      href: "/admin/matches",
      title: "Match Inspection",
      desc: "Inspect cycle, sequence, prediction window, and outbox backlog.",
    },
    {
      href: "/admin/simulator",
      title: "Simulator Control",
      desc: "Execute audited, idempotent single-step deliveries.",
    },
    {
      href: "/admin/moderation",
      title: "Moderation Queue",
      desc: "Review reported messages, dismiss/resolve, and remove abusive chat.",
    },
    {
      href: "/admin/users",
      title: "Account Inspection",
      desc: "Inspect fan accounts and manage chat posting restrictions.",
    },
    {
      href: "/admin/system",
      title: "Operator Diagnostics",
      desc: "Live PostgreSQL, Redis, outbox, and push delivery telemetry.",
    },
  ];

  return (
    <AdminShell title="Administrator Operations Console">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5 transition-colors hover:border-[var(--kb-pitch)]"
          >
            <h2 className="text-base font-bold text-[var(--kb-ink)]">{c.title}</h2>
            <p className="mt-1 text-sm text-[var(--kb-secondary)]">{c.desc}</p>
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
