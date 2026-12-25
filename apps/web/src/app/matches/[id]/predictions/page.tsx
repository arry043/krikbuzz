import { Suspense } from "react";
import { PredictionsPageView } from "@/features/predictions/components/predictions-page-view";

export default async function MatchPredictionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading predictions…</div>}>
      <PredictionsPageView matchId={id} />
    </Suspense>
  );
}
