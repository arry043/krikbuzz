"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface MobileSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/**
 * Accessible mobile bottom sheet with Escape support, body scroll lock,
 * dynamic viewport sizing (dvh), and focus restoration.
 */
export function MobileSheet({ open, onClose, title, subtitle, children }: MobileSheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 transition-opacity duration-200 motion-reduce:transition-none"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-2xl border-t border-[var(--kb-rule)] bg-[var(--kb-paper)] pb-[env(safe-area-inset-bottom)] shadow-xl transition-transform duration-200 motion-reduce:transition-none"
      >
        <div className="flex justify-center pt-2.5">
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-[var(--kb-rule)]" />
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-[var(--kb-rule)] px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[var(--kb-ink)]">{title}</h2>
            {subtitle ? (
              <p className="truncate text-xs text-[var(--kb-secondary)]">{subtitle}</p>
            ) : null}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--kb-radius-sm)] text-[var(--kb-ink)] hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[var(--kb-pitch)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>
      </div>
    </div>
  );
}
