import { Suspense } from "react";
import { LeaderboardView } from "@/features/predictions/components/leaderboard-view";

export default async function MatchLeaderboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading leaderboard…</div>}>
      <LeaderboardView matchId={id} />
    </Suspense>
  );
}
