import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="w-full space-y-4 rounded-xl border border-kb-border bg-kb-surface p-8">
        <p className="font-mono text-sm font-semibold text-kb-prediction">404</p>
        <h1 className="font-display text-2xl font-bold text-kb-text">Page not found</h1>
        <p className="text-sm text-kb-muted">
          The requested page does not exist in this Phase-00 shell.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-kb-primary px-6 text-sm font-semibold text-kb-canvas"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}
