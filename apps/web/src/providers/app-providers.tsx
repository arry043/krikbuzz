"use client";

import type { ReactNode } from "react";
import { TooltipProvider } from "@krikbuzz/ui";
import { useSessionBootstrap } from "@/features/auth/hooks/use-session";
import { usePwa } from "@/features/pwa/use-pwa";
import { GlobalShortcuts } from "@/features/shortcuts/global-shortcuts";
import { QueryProvider } from "./query-provider";

function AuthSessionBootstrap({ children }: { children: ReactNode }) {
  useSessionBootstrap();
  usePwa();
  return (
    <>
      {children}
      <GlobalShortcuts />
    </>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AuthSessionBootstrap>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </AuthSessionBootstrap>
    </QueryProvider>
  );
}
