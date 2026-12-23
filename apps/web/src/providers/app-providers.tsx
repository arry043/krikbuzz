"use client";

import type { ReactNode } from "react";
import { TooltipProvider } from "@krikbuzz/ui";
import { QueryProvider } from "./query-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
    </QueryProvider>
  );
}
