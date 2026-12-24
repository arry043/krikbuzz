"use client";

import type { ReactNode } from "react";
import { TooltipProvider } from "@krikbuzz/ui";
import { useSessionBootstrap } from "@/features/auth/hooks/use-session";
import { QueryProvider } from "./query-provider";

function AuthSessionBootstrap({ children }: { children: ReactNode }) {
  useSessionBootstrap();
  return <>{children}</>;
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
