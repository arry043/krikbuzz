"use client";

import { Download, CheckCircle2 } from "lucide-react";
import { Button } from "@krikbuzz/ui";
import { usePwa } from "./use-pwa";

export function InstallAppButton() {
  const { isStandalone, canInstallPrompt, updateAvailable, promptInstall, applyUpdate } = usePwa();

  if (updateAvailable) {
    return (
      <Button variant="secondary" onClick={applyUpdate} className="min-h-[36px] px-3 text-xs">
        Update app
      </Button>
    );
  }

  if (isStandalone) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--kb-pitch)]">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Installed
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
      className="min-h-[36px] px-3 text-xs"
      aria-label="Install Krikbuzz Live app"
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Install App</span>
    </Button>
  );
}
