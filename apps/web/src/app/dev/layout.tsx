import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { isDevPreviewEnabled } from "@/config/routes";

export const dynamic = "force-dynamic";

export default function DevPreviewLayout({ children }: { children: ReactNode }) {
  if (!isDevPreviewEnabled()) {
    notFound();
  }

  return <>{children}</>;
}
