import type { ReactNode } from "react";
import { cn } from "@krikbuzz/ui";

export interface SurfacePanelProps {
  children: ReactNode;
  className?: string;
}

export function SurfacePanel({ children, className }: SurfacePanelProps) {
  return (
    <section
      className={cn("rounded-xl border border-kb-border bg-kb-surface p-5 sm:p-6", className)}
    >
      {children}
    </section>
  );
}
