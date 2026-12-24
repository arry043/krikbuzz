export default function MatchLoading() {
  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-8" aria-busy="true">
      <div className="h-28 animate-pulse rounded-[var(--kb-radius-md)] bg-[var(--kb-pitch)]/20" />
      <div className="h-56 animate-pulse rounded-[var(--kb-radius-md)] border border-[var(--kb-rule)] bg-[var(--kb-sheet)]" />
    </div>
  );
}
