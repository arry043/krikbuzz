"use client";

import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import {
  AppHeader,
  BrandLogo,
  Button,
  PageContainer,
  SectionHeader,
  StatusIndicator,
} from "@krikbuzz/ui";

import { AccountMenu, useAuthStore } from "@/features/auth";
import { usePushNotifications } from "@/features/notifications/use-push-notifications";

export default function NotificationSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const push = usePushNotifications("demo", Boolean(user));

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader left={<BrandLogo />} right={<AccountMenu />} />
      <PageContainer>
        <main id="main-content" className="mx-auto max-w-2xl space-y-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kb-rule)] pb-4">
            <h1 className="font-[family-name:var(--kb-font-display)] text-3xl font-bold tracking-tight">
              Wicket Notification Settings
            </h1>
            <Link
              href="/settings"
              className="text-sm font-semibold text-[var(--kb-link)] hover:underline"
            >
              Back to Settings
            </Link>
          </div>

          <section className="space-y-4 rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5">
            <SectionHeader
              title="Wicket Alerts (Current Device)"
              subtitle="Receive a background notification when a committed wicket falls."
              accentRule
              action={
                <StatusIndicator
                  tone={
                    push.isFullyActive
                      ? "positive"
                      : push.permission === "denied"
                        ? "danger"
                        : "neutral"
                  }
                  label={
                    push.isFullyActive
                      ? "Active"
                      : push.permission === "denied"
                        ? "Blocked"
                        : "Inactive"
                  }
                />
              }
            />

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Browser Support</dt>
                <dd className="mt-1 font-semibold">
                  {push.supported ? "Supported" : "Unavailable on this browser"}
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Browser Permission</dt>
                <dd className="mt-1 font-semibold capitalize">{push.permission}</dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">VAPID Server Config</dt>
                <dd className="mt-1 font-semibold">
                  {push.vapidConfigured ? "Configured" : "Not configured (keys missing)"}
                </dd>
              </div>
              <div className="rounded bg-[var(--kb-paper)] p-3">
                <dt className="text-[var(--kb-secondary)]">Active Device Subscriptions</dt>
                <dd className="mt-1 font-semibold">{push.activeBackendCount}</dd>
              </div>
            </dl>

            {push.error ? (
              <p
                role="alert"
                className="rounded bg-[var(--kb-alert-wash)] p-3 text-xs text-[var(--kb-live)]"
              >
                {push.error}
              </p>
            ) : null}

            {!user ? (
              <p className="text-xs text-[var(--kb-secondary)]">
                <Link
                  href="/login?returnTo=/settings/notifications"
                  className="font-semibold text-[var(--kb-link)] underline"
                >
                  Sign in
                </Link>{" "}
                to register this device for background wicket notifications.
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {push.isFullyActive ? (
                  <Button
                    variant="secondary"
                    disabled={push.busy}
                    onClick={() => void push.disableAlerts()}
                  >
                    <BellOff className="h-4 w-4" aria-hidden="true" />
                    <span>Disable wicket alerts</span>
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    disabled={push.busy || !push.supported}
                    onClick={() => void push.enableAlerts()}
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    <span>Enable wicket alerts</span>
                  </Button>
                )}
              </div>
            )}
          </section>
        </main>
      </PageContainer>
    </div>
  );
}
