"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader, BrandLogo, PageContainer } from "@krikbuzz/ui";

export interface AuthLayoutProps {
  sectionLabel: string;
  heading: string;
  subheading: string;
  children: ReactNode;
}

export function AuthLayout({ sectionLabel, heading, subheading, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader
        left={<BrandLogo />}
        right={
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-sm font-semibold text-[var(--kb-secondary)] hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
          >
            Back to Match Centre
          </Link>
        }
      />

      <PageContainer>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[440px] py-8 focus:outline-none sm:py-12"
        >
          <div className="border-t-2 border-[var(--kb-pitch)] bg-[var(--kb-sheet)] p-6 shadow-none ring-1 ring-[var(--kb-rule)] sm:p-8">
            <div className="space-y-2 border-b border-[var(--kb-rule)] pb-5">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-1 rounded-full bg-[var(--kb-orange)]"
                />
                <span className="kb-type-label text-[var(--kb-secondary)]">{sectionLabel}</span>
              </div>
              <h1 className="kb-type-section text-3xl text-[var(--kb-ink)]">{heading}</h1>
              <p className="text-sm leading-5 text-[var(--kb-secondary)]">{subheading}</p>
            </div>

            <div className="pt-6">{children}</div>
          </div>
        </main>
      </PageContainer>
    </div>
  );
}
