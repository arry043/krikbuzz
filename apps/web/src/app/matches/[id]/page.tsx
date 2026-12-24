import { LiveMatchView } from "@/features/live-match/components/live-match-view";

export default async function MatchHubPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LiveMatchView matchId={id} ownedByLayout />;
}
