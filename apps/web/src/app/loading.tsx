export default function Loading() {
  return (
    <div
      className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center gap-4 px-4 py-12 sm:px-6"
      aria-busy="true"
      aria-label="Loading Krikbuzz Live"
    >
      <div className="h-8 w-48 animate-pulse rounded-lg bg-kb-surface" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-kb-surface" />
      <div className="mt-4 h-36 w-full animate-pulse rounded-xl border border-kb-border bg-kb-surface" />
    </div>
  );
}
