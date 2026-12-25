"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { usePreferencesStore } from "@/stores/preferences.store";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true'], [role='dialog']"));
}

export function GlobalShortcuts() {
  const router = useRouter();
  const enabled = usePreferencesStore((s) => s.keyboardShortcuts);
  const [helpOpen, setHelpOpen] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && helpOpen) {
        e.preventDefault();
        setHelpOpen(false);
        openerRef.current?.focus();
        return;
      }

      if (!enabled) return;
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.key === "?") {
        e.preventDefault();
        openerRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setHelpOpen((v) => !v);
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === "s") {
        e.preventDefault();
        router.push("/matches/demo/scorecard");
      } else if (lower === "a") {
        e.preventDefault();
        router.push("/matches/demo/ask");
      } else if (lower === "l") {
        e.preventDefault();
        router.push("/matches/demo");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, helpOpen, router]);

  if (!helpOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-md rounded border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-[var(--kb-rule)] pb-3">
          <h2 id="shortcuts-dialog-title" className="text-base font-bold text-[var(--kb-ink)]">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            aria-label="Close keyboard shortcuts"
            onClick={() => {
              setHelpOpen(false);
              openerRef.current?.focus();
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-[var(--kb-paper)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-[var(--kb-secondary)]">Open Live Match Hub</dt>
            <dd className="rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2 py-0.5 font-mono text-xs">
              L
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--kb-secondary)]">Open Complete Scorecard</dt>
            <dd className="rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2 py-0.5 font-mono text-xs">
              S
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--kb-secondary)]">Open Ask the Match</dt>
            <dd className="rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2 py-0.5 font-mono text-xs">
              A
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[var(--kb-secondary)]">Toggle Shortcut Help</dt>
            <dd className="rounded border border-[var(--kb-rule)] bg-[var(--kb-paper)] px-2 py-0.5 font-mono text-xs">
              ?
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
