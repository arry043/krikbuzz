import { Layers, Radio, Server, ShieldCheck } from "lucide-react";

import { ConnectivityPanel } from "@/components/common/connectivity-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { SurfacePanel } from "@/components/ui/surface-panel";
import { APP_PUBLIC_CONFIG } from "@/config/app";

const SERVICE_ROADMAP = [
  {
    name: "Next.js Web Shell",
    status: "Active",
    detail: "Responsive App Router foundation and live health probe",
    tone: "success" as const,
  },
  {
    name: "NestJS API",
    status: "Active",
    detail: "GET /api/health and GET /api/health/ready operational",
    tone: "success" as const,
  },
  {
    name: "PostgreSQL & Redis",
    status: "Ready",
    detail: "Persistent containers configured; Prisma schema arrives in PHASE-02",
    tone: "info" as const,
  },
  {
    name: "Simulator & Outbox Relay",
    status: "Idle",
    detail: "Scaffolded processes; delivery engine arrives in PHASE-03 / PHASE-04",
    tone: "warning" as const,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-kb-canvas">
      <header className="border-b border-kb-border bg-kb-surface/90">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-kb-primary text-kb-canvas"
              aria-hidden="true"
            >
              <Radio className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-kb-text">
              {APP_PUBLIC_CONFIG.appName}
            </span>
          </div>
          <StatusBadge tone="primary">{APP_PUBLIC_CONFIG.phase}</StatusBadge>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="info">Foundation Shell</StatusBadge>
            <StatusBadge tone="neutral">Env: {APP_PUBLIC_CONFIG.environment}</StatusBadge>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-kb-text sm:text-5xl">
            {APP_PUBLIC_CONFIG.appName}
          </h1>
          <p className="max-w-2xl text-base text-kb-muted sm:text-lg">
            {APP_PUBLIC_CONFIG.tagline} Monorepo, Docker infrastructure, and health contracts are
            initialized. Live match feeds, predictions, chat, and AI arrive in subsequent phases.
          </p>
        </section>

        <ConnectivityPanel />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SurfacePanel className="space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-kb-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-kb-text">Environment Summary</h2>
            </div>
            <dl className="divide-y divide-kb-border text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-kb-muted">Current Phase</dt>
                <dd className="font-mono font-semibold text-kb-primary">
                  {APP_PUBLIC_CONFIG.phase}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-kb-muted">Runtime Environment</dt>
                <dd className="font-mono text-kb-text">{APP_PUBLIC_CONFIG.environment}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-kb-muted">Liveness Contract</dt>
                <dd className="font-mono text-kb-text">{APP_PUBLIC_CONFIG.healthEndpoint}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-kb-muted">Readiness Probe</dt>
                <dd className="font-mono text-kb-text">{APP_PUBLIC_CONFIG.readinessEndpoint}</dd>
              </div>
            </dl>
          </SurfacePanel>

          <SurfacePanel className="space-y-3">
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-kb-prediction" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-kb-text">Phase-00 Services</h2>
            </div>
            <ul className="divide-y divide-kb-border">
              {SERVICE_ROADMAP.map((service) => (
                <li key={service.name} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-kb-text">{service.name}</p>
                    <p className="text-xs text-kb-muted">{service.detail}</p>
                  </div>
                  <StatusBadge tone={service.tone} className="shrink-0">
                    {service.status}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          </SurfacePanel>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-kb-border pt-6 text-xs text-kb-muted">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-kb-success" aria-hidden="true" />
            <span>No simulated match scores, chat messages, or AI output are fabricated here.</span>
          </div>
          <span>Krikbuzz Live · {APP_PUBLIC_CONFIG.phase}</span>
        </footer>
      </main>
    </div>
  );
}
