import * as React from "react";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { cn } from "../utilities/cn";

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  const dims =
    size === "lg" ? "h-12 w-12 text-base" : size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";

  return (
    <AvatarPrimitive.Root
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--kb-rule)] bg-[var(--kb-wash)] font-semibold text-[var(--kb-pitch)]",
        dims,
        className,
      )}
    >
      {src ? (
        <AvatarPrimitive.Image src={src} alt={name} className="h-full w-full object-cover" />
      ) : null}
      <AvatarPrimitive.Fallback delayMs={0} aria-label={name}>
        {getInitials(name)}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

export type BadgeTone = "neutral" | "pitch" | "wash" | "amber" | "live" | "link";

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: "border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-secondary)]",
  pitch: "border-transparent bg-[var(--kb-pitch)] text-[var(--kb-on-pitch)]",
  wash: "border-[var(--kb-rule)] bg-[var(--kb-wash)] text-[var(--kb-pitch)]",
  amber: "border-[var(--kb-marker)] bg-[var(--kb-paper)] text-[var(--kb-amber-ink)]",
  live: "border-transparent bg-[var(--kb-alert-wash)] text-[var(--kb-live)]",
  link: "border-[var(--kb-link)] bg-[var(--kb-sheet)] text-[var(--kb-link)]",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-xs leading-4 font-bold uppercase tracking-[0.05em]",
        BADGE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export interface StatusIndicatorProps {
  tone: "positive" | "warning" | "danger" | "neutral";
  label: string;
  detail?: string;
  className?: string;
}

export function StatusIndicator({ tone, label, detail, className }: StatusIndicatorProps) {
  const Icon = tone === "positive" ? CheckCircle2 : tone === "danger" ? AlertCircle : Info;
  const toneClass =
    tone === "positive"
      ? "text-[var(--kb-pitch)] bg-[var(--kb-wash)]"
      : tone === "warning"
        ? "text-[var(--kb-amber-ink)] bg-[var(--kb-paper)] border border-[var(--kb-marker)]"
        : tone === "danger"
          ? "text-[var(--kb-live)] bg-[var(--kb-alert-wash)]"
          : "text-[var(--kb-secondary)] bg-[var(--kb-paper)] border border-[var(--kb-rule)]";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-bold tracking-[0.03em]",
        toneClass,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {detail ? <span className="font-normal text-[var(--kb-secondary)]">· {detail}</span> : null}
    </span>
  );
}

export function Spinner({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn("inline-flex items-center gap-2", className)}
    >
      <Loader2 className="h-5 w-5 animate-spin text-[var(--kb-pitch)]" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[6px] bg-[var(--kb-rule)]/70", className)}
    />
  );
}

export interface AlertProps {
  tone: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Alert({ tone, title, children, className }: AlertProps) {
  const Icon =
    tone === "success" ? CheckCircle2 : tone === "error" || tone === "warning" ? AlertCircle : Info;
  const styles =
    tone === "success"
      ? "border-l-4 border-l-[var(--kb-pitch)] bg-[var(--kb-wash)] text-[var(--kb-ink)]"
      : tone === "error"
        ? "border-l-4 border-l-[var(--kb-live)] bg-[var(--kb-alert-wash)] text-[var(--kb-ink)]"
        : tone === "warning"
          ? "border-l-4 border-l-[var(--kb-marker)] bg-[var(--kb-sheet)] border border-[var(--kb-rule)] text-[var(--kb-ink)]"
          : "border-l-4 border-l-[var(--kb-link)] bg-[var(--kb-sheet)] border border-[var(--kb-rule)] text-[var(--kb-ink)]";

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("p-3.5 text-sm", styles, className)}
    >
      <div className="flex items-start gap-2.5">
        <Icon
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0",
            tone === "error"
              ? "text-[var(--kb-live)]"
              : tone === "warning"
                ? "text-[var(--kb-amber-ink)]"
                : tone === "success"
                  ? "text-[var(--kb-pitch)]"
                  : "text-[var(--kb-link)]",
          )}
          aria-hidden="true"
        />
        <div className="space-y-1">
          {title ? <p className="font-semibold text-[var(--kb-ink)]">{title}</p> : null}
          <div className="text-[var(--kb-ink)]">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border-y border-[var(--kb-rule)] py-8 text-center sm:px-6", className)}>
      <p className="text-base font-bold text-[var(--kb-ink)]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-[var(--kb-secondary)]">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  requestId,
  action,
  className,
}: {
  title?: string;
  description: string;
  requestId?: string | null;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "border-l-4 border-l-[var(--kb-live)] bg-[var(--kb-alert-wash)] p-4 sm:p-5",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--kb-live)]" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="text-base font-bold text-[var(--kb-ink)]">{title}</p>
          <p className="text-sm text-[var(--kb-ink)]">{description}</p>
          {requestId ? (
            <p className="font-mono text-xs text-[var(--kb-secondary)]">Request ID: {requestId}</p>
          ) : null}
          {action ? <div className="pt-2">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function LoadingState({
  label = "Loading…",
  rows = 3,
  className,
}: {
  label?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <div aria-busy="true" aria-label={label} className={cn("space-y-3 py-4", className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} className={idx === 0 ? "h-7 w-2/3" : "h-5 w-full"} />
      ))}
    </div>
  );
}

export function VisuallyHidden({ children }: { children: React.ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

export function SkipLink({
  href = "#main-content",
  children = "Skip to main content",
}: {
  href?: string;
  children?: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[var(--kb-z-toast)] focus:rounded-[6px] focus:bg-[var(--kb-pitch)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--kb-on-pitch)] focus:outline-[3px] focus:outline-offset-[3px] focus:outline-[var(--kb-focus-paper)]"
    >
      {children}
    </a>
  );
}
