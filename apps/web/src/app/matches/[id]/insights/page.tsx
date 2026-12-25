import { InsightsView } from "@/features/insights/components/insights-view";

export default async function MatchInsightsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InsightsView matchId={id} />;
}
