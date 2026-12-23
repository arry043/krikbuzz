import type { ReactNode } from "react";
import { cn } from "@krikbuzz/ui";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "primary" | "info";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-kb-surface-elevated text-kb-muted border-kb-border",
  success: "bg-kb-success/15 text-kb-success border-kb-success/35",
  warning: "bg-kb-prediction/15 text-kb-prediction border-kb-prediction/35",
  danger: "bg-kb-live/15 text-kb-live border-kb-live/35",
  primary: "bg-kb-primary text-kb-canvas border-kb-primary font-semibold",
  info: "bg-kb-secondary/15 text-kb-secondary border-kb-secondary/35",
};

export interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function StatusBadge({ tone = "neutral", children, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tracking-wide",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
