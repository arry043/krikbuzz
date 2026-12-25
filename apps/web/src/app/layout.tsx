import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SkipLink } from "@krikbuzz/ui";

import { AppProviders } from "@/providers/app-providers";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Every Ball. Every Moment. Live.",
  description:
    "Krikbuzz Live — The cricket edition. Real-time cricket match centre with AI commentary, predictions, and grounded answers.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Krikbuzz Live",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#073C32",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[var(--kb-paper)] font-[family-name:var(--kb-font-body)] text-[var(--kb-ink)] antialiased">
        <SkipLink />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
