"use client";

import { Download, CheckCircle2 } from "lucide-react";
import { Button } from "@krikbuzz/ui";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { usePwa } from "./use-pwa";

export function InstallAppButton() {
  const { isStandalone, canInstallPrompt, updateAvailable, promptInstall, applyUpdate } = usePwa();
  const { isAuthenticated } = useAuth();

  if (updateAvailable) {
    return (
      <Button
        variant="secondary"
        onClick={applyUpdate}
        className="min-h-[44px] px-2.5 text-xs sm:min-h-[38px] sm:px-3"
      >
        Update app
      </Button>
    );
  }

  if (isStandalone) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--kb-pitch)]">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Installed</span>
      </span>
    );
  }

  if (!canInstallPrompt) {
    return null;
  }

  return (
    <Button
      variant="secondary"
      onClick={() => {
        void promptInstall();
      }}
      className={
        isAuthenticated
          ? "min-h-[44px] min-w-[44px] px-0 text-xs sm:min-h-[38px] sm:min-w-0 sm:px-3"
          : "hidden min-h-[44px] min-w-[44px] px-0 text-xs min-[390px]:inline-flex sm:min-h-[38px] sm:min-w-0 sm:px-3"
      }
      aria-label="Install Krikbuzz Live app"
      title="Install Krikbuzz Live"
    >
      <Download className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
      <span className="hidden sm:inline">Install App</span>
    </Button>
  );
}
