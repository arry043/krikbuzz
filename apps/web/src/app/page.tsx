import Link from "next/link";
import {
  AppHeader,
  Badge,
  BrandLogo,
  Button,
  ConnectionIndicator,
  PageContainer,
  SectionHeader,
} from "@krikbuzz/ui";

import { ConnectivityPanel } from "@/components/common/connectivity-panel";
import { APP_PUBLIC_CONFIG } from "@/config/app";
import { isDevPreviewEnabled, PLANNED_APPLICATION_ROUTES } from "@/config/routes";

const FOUNDATION_MODULES = [
  {
    name: "Shared Runtime Contracts (@krikbuzz/contracts)",
    detail: "Zod schemas for all 11 mandatory REST paths, 13 native WebSocket events, and errors.",
    status: "Active",
    tone: "wash" as const,
  },
  {
    name: "Editorial Design System (@krikbuzz/ui)",
    detail:
      "Pitch-green & warm-paper tokens, self-hosted typography, primitives, and cricket components.",
    status: "Active",
    tone: "wash" as const,
  },
  {
    name: "NestJS Health & Validation API (@krikbuzz/api)",
    detail: "GET /api/health, GET /api/health/ready, ZodValidationPipe, and X-Request-Id tracing.",
    status: "Active",
    tone: "wash" as const,
  },
  {
    name: "Database, Auth, Simulator & Live Feed",
    detail: "Scheduled for PHASE-02 through PHASE-05. No scores or user activity are fabricated.",
    status: "Pending",
    tone: "amber" as const,
  },
];

export default function HomePage() {
  const showDevLinks = isDevPreviewEnabled();

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            <Badge tone="neutral" className="hidden sm:inline-flex">
              {APP_PUBLIC_CONFIG.phase}
            </Badge>
            <Badge tone="wash">Env: {APP_PUBLIC_CONFIG.environment}</Badge>
          </div>
        }
      />

      {/* Editorial Pitch Green Masthead Band — DESIGN.md V2.0 */}
      <section
        aria-label="Krikbuzz Live application status"
        className="bg-[var(--kb-pitch)] px-4 py-6 text-[var(--kb-on-pitch)] sm:px-6 md:py-8"
      >
        <div className="mx-auto max-w-[1440px] space-y-3 lg:px-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="kb-type-label text-[var(--kb-on-pitch-muted)]">
              {APP_PUBLIC_CONFIG.edition} · {APP_PUBLIC_CONFIG.phase}
            </span>
            <ConnectionIndicator status="idle" onPitch />
          </div>

          <h1 className="kb-type-section text-3xl text-[var(--kb-on-pitch)] sm:text-5xl">
            {APP_PUBLIC_CONFIG.appName}
          </h1>

          <p className="max-w-[65ch] text-base text-[var(--kb-on-pitch-muted)] sm:text-lg">
            {APP_PUBLIC_CONFIG.tagline} Shared contracts, editorial design tokens, accessible UI
            components, and API foundations are active. Live cricket scoring begins in PHASE-03.
          </p>

          {showDevLinks ? (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button variant="on-pitch" asChild>
                <Link href="/dev/design-system">Open Design System Preview</Link>
              </Button>
              <Button variant="on-pitch" asChild>
                <Link href="/dev/match-preview">Open Match Experience Preview</Link>
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      <PageContainer>
        <main id="main-content" tabIndex={-1} className="space-y-8 py-6 focus:outline-none sm:py-8">
          <ConnectivityPanel />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <section aria-label="Phase-01 foundation status" className="space-y-3">
              <SectionHeader
                title="Foundation Modules"
                subtitle="Truthful status of implemented packages and upcoming phases"
              />
              <ul className="divide-y divide-[var(--kb-rule)] border-b border-[var(--kb-rule)]">
                {FOUNDATION_MODULES.map((mod) => (
                  <li key={mod.name} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--kb-ink)]">{mod.name}</p>
                      <p className="mt-0.5 text-sm text-[var(--kb-secondary)]">{mod.detail}</p>
                    </div>
                    <Badge tone={mod.tone} className="shrink-0">
                      {mod.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label="Planned route architecture" className="space-y-3">
              <SectionHeader
                title="Route Architecture"
                subtitle="23 specified application routes prepared for PHASE-02+"
              />
              <div className="divide-y divide-[var(--kb-rule)] border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                {PLANNED_APPLICATION_ROUTES.slice(0, 8).map((route) => (
                  <div
                    key={route.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[var(--kb-ink)]">{route.label}</span>
                      <span className="max-w-full truncate font-mono text-xs text-[var(--kb-secondary)]">
                        {route.path}
                      </span>
                    </div>
                    <Badge tone={route.enabledInPhase01 ? "wash" : "neutral"} className="shrink-0">
                      {route.enabledInPhase01 ? "Active" : route.phase}
                    </Badge>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[var(--kb-secondary)]">
                Unimplemented routes stay disabled here rather than serving placeholder data.
              </p>
            </section>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--kb-rule)] pt-4 text-xs text-[var(--kb-secondary)]">
            <span>
              No live cricket scores, fan chat messages, or AI outputs are fabricated in PHASE-01.
            </span>
            <span>
              {APP_PUBLIC_CONFIG.appName} · {APP_PUBLIC_CONFIG.phase}
            </span>
          </footer>
        </main>
      </PageContainer>
    </div>
  );
}
