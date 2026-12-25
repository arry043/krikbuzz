"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Copy, Check } from "lucide-react";
import { AppHeader, BrandLogo, Button, PageContainer, SectionHeader } from "@krikbuzz/ui";

import { AccountMenu, useAuthStore } from "@/features/auth";
import { useTranslation } from "@/features/i18n/messages";
import { useLiveMatchStore } from "@/features/live-match/stores/live-match.store";
import { readMatchCheckpoint } from "@/features/live-match/storage/match-checkpoint";
import { usePwa } from "@/features/pwa/use-pwa";
import { usePreferencesStore } from "@/stores/preferences.store";

export default function SettingsPage() {
  const { t } = useTranslation();
  const prefs = usePreferencesStore();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const liveMatch = useLiveMatchStore((s) => s.match);
  const feedStatus = useLiveMatchStore((s) => s.feedStatus);
  const lastUpdatedAt = useLiveMatchStore((s) => s.lastUpdatedAt);
  const pwa = usePwa();

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [checkpointInfo, setCheckpointInfo] = useState<{
    lastSeq: number;
    updatedAt: number;
  } | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  useEffect(() => {
    void readMatchCheckpoint("demo").then((cp) => {
      if (cp) {
        setCheckpointInfo({ lastSeq: cp.lastSeq, updatedAt: cp.updatedAt });
      }
    });
  }, []);

  const handleSave = async () => {
    setSavedNotice(null);
    if (!user || !accessToken) {
      setSavedNotice("Preferences saved locally on this device.");
      return;
    }

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          preferences: {
            language: prefs.language,
            dataSaver: prefs.dataSaver,
            reducedMotion: prefs.reducedMotion,
            liveAnnouncements: prefs.liveAnnouncements,
            keyboardShortcuts: prefs.keyboardShortcuts,
            voicePlayback: prefs.voicePlayback,
          },
        }),
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSavedNotice("Preferences saved to your account.");
    } catch {
      setSavedNotice("Unable to save to server right now; local preference retained.");
    }
  };

  const handleCopyDiagnostics = async () => {
    const sanitized = {
      feedStatus,
      matchId: liveMatch?.id ?? "demo",
      cycleId: liveMatch?.cycleId ?? null,
      lastSeq: liveMatch?.lastSeq ?? null,
      lastUpdatedAt: lastUpdatedAt ? new Date(lastUpdatedAt).toISOString() : null,
      offlineCheckpoint: checkpointInfo
        ? {
            lastSeq: checkpointInfo.lastSeq,
            savedAt: new Date(checkpointInfo.updatedAt).toISOString(),
          }
        : null,
      swRegistered: pwa.swRegistered,
      swVersion: pwa.swVersion,
      dataSaver: prefs.dataSaver,
      language: prefs.language,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(sanitized, null, 2));
      setCopiedDiag(true);
      setTimeout(() => setCopiedDiag(false), 3000);
    } catch {
      setCopiedDiag(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader left={<BrandLogo />} right={<AccountMenu />} />
      <PageContainer>
        <main id="main-content" className="mx-auto max-w-3xl space-y-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kb-rule)] pb-4">
            <h1 className="font-[family-name:var(--kb-font-display)] text-3xl font-bold tracking-tight">
              {t("settings.title")}
            </h1>
            <Link
              href="/matches/demo"
              className="text-sm font-semibold text-[var(--kb-link)] hover:underline"
            >
              {t("action.returnToLive")}
            </Link>
          </div>

          <section className="space-y-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
            <SectionHeader title="Preferences" accentRule />

            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between gap-4">
                <span className="font-medium">{t("settings.language")}</span>
                <select
                  aria-label={t("settings.language")}
                  value={prefs.language}
                  onChange={(e) =>
                    prefs.setPreferences({ language: e.target.value === "hi" ? "hi" : "en" })
                  }
                  className="min-h-[40px] rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-3 text-sm"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-4">
                <div>
                  <span className="font-medium">{t("settings.dataSaver")}</span>
                  <p className="text-xs text-[var(--kb-secondary)]">
                    Disables decorative animations and background polling while preserving live ball
                    delivery.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.dataSaver}
                  onChange={(e) => prefs.setPreferences({ dataSaver: e.target.checked })}
                  className="h-5 w-5 accent-[var(--kb-pitch)]"
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <span className="font-medium">{t("settings.reducedMotion")}</span>
                <input
                  type="checkbox"
                  checked={prefs.reducedMotion}
                  onChange={(e) => prefs.setPreferences({ reducedMotion: e.target.checked })}
                  className="h-5 w-5 accent-[var(--kb-pitch)]"
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <span className="font-medium">{t("settings.shortcuts")}</span>
                <input
                  type="checkbox"
                  checked={prefs.keyboardShortcuts}
                  onChange={(e) => prefs.setPreferences({ keyboardShortcuts: e.target.checked })}
                  className="h-5 w-5 accent-[var(--kb-pitch)]"
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <span className="font-medium">{t("settings.announcements")}</span>
                <input
                  type="checkbox"
                  checked={prefs.liveAnnouncements}
                  onChange={(e) => prefs.setPreferences({ liveAnnouncements: e.target.checked })}
                  className="h-5 w-5 accent-[var(--kb-pitch)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button variant="primary" onClick={() => void handleSave()}>
                {t("action.saveChanges")}
              </Button>
              <Link
                href="/settings/notifications"
                className="inline-flex min-h-[44px] items-center rounded border border-[var(--kb-rule)] px-4 text-sm font-semibold hover:bg-[var(--kb-paper)]"
              >
                {t("settings.notificationsLink")}
              </Link>
              {savedNotice ? (
                <span role="status" className="text-xs font-medium text-[var(--kb-pitch)]">
                  {savedNotice}
                </span>
              ) : null}
            </div>
          </section>

          <section
            aria-label="Fan connection diagnostics"
            className="space-y-3 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5"
          >
            <SectionHeader
              title="Fan Connection Diagnostics"
              subtitle="Non-sensitive local realtime and storage telemetry"
              accentRule
              action={
                <Button
                  variant="secondary"
                  onClick={() => void handleCopyDiagnostics()}
                  className="min-h-[36px] px-3 text-xs"
                >
                  {copiedDiag ? (
                    <Check className="h-3.5 w-3.5 text-[var(--kb-pitch)]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedDiag ? "Copied diagnostics" : "Copy sanitized diagnostics"}</span>
                </Button>
              }
            />

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Realtime Feed Status</dt>
                <dd className="mt-1 font-mono font-semibold">{feedStatus}</dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Applied Sequence / Cycle</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {liveMatch
                    ? `Seq #${liveMatch.lastSeq} · Cycle ${liveMatch.cycleId}`
                    : "Not loaded"}
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">IndexedDB Offline Snapshot</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {checkpointInfo
                    ? `#${checkpointInfo.lastSeq} · ${new Date(checkpointInfo.updatedAt).toLocaleTimeString()}`
                    : "No saved snapshot yet"}
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Service Worker</dt>
                <dd className="mt-1 font-mono font-semibold">
                  {pwa.swRegistered ? `Registered (${pwa.swVersion ?? "v1"})` : "Not registered"}
                </dd>
              </div>
            </dl>
          </section>
        </main>
      </PageContainer>
    </div>
  );
}
