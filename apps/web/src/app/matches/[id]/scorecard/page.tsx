import { Suspense } from "react";
import { ScorecardView } from "@/features/live-match/components/scorecard-view";

export default async function MatchScorecardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading scorecard…</div>}>
      <ScorecardView matchId={id} />
    </Suspense>
  );
}
