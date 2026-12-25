"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, SectionHeader } from "@krikbuzz/ui";
import { adminApi, type AdminAccountItem } from "@/features/admin/admin.api";
import { AdminShell } from "@/features/admin/components/admin-shell";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminAccountItem[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (q?: string) => {
    try {
      const list = await adminApi.getUsers(q);
      setUsers(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load accounts.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleRestriction = async (u: AdminAccountItem) => {
    const isRestricted = Boolean(u.restrictedUntil && Date.parse(u.restrictedUntil) > Date.now());
    try {
      await adminApi.restrictUser(
        u.id,
        isRestricted ? null : 60,
        isRestricted ? "Restriction lifted by administrator" : "60-minute chat restriction",
      );
      await load(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update restriction.");
    }
  };

  return (
    <AdminShell title="Authorized Account Inspection">
      {error ? (
        <p role="alert" className="text-sm text-[var(--kb-live)]">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <input
          type="search"
          placeholder="Search name or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] px-3 py-2 text-sm"
        />
        <Button variant="secondary" onClick={() => void load(query)}>
          Search
        </Button>
      </div>

      <section className="rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
        <SectionHeader title="Accounts (Sanitized)" accentRule />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--kb-rule)] text-[var(--kb-secondary)]">
                <th className="py-1.5 pr-3">Name</th>
                <th className="py-1.5 pr-3">Email</th>
                <th className="py-1.5 pr-3">Role</th>
                <th className="py-1.5 pr-3">Picks / Chat</th>
                <th className="py-1.5 pr-3">Restriction</th>
                <th className="py-1.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--kb-rule)]">
              {users.map((u) => {
                const restricted = Boolean(
                  u.restrictedUntil && Date.parse(u.restrictedUntil) > Date.now(),
                );
                return (
                  <tr key={u.id}>
                    <td className="py-2 pr-3 font-medium">{u.name}</td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3 uppercase">{u.role}</td>
                    <td className="py-2 pr-3">
                      {u.predictionCount} / {u.chatCount}
                    </td>
                    <td className="py-2 pr-3">
                      {restricted && u.restrictedUntil
                        ? `Until ${new Date(u.restrictedUntil).toLocaleTimeString()}`
                        : "Active"}
                    </td>
                    <td className="py-2">
                      {u.role !== "admin" ? (
                        <Button
                          variant="secondary"
                          onClick={() => void toggleRestriction(u)}
                          className="min-h-[30px] px-2 text-xs"
                        >
                          {restricted ? "Lift restriction" : "Mute 60m"}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}
