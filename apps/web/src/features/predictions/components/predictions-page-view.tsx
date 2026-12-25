"use client";

import { PageContainer } from "@krikbuzz/ui";
import { useLiveMatch } from "@/features/live-match/hooks/use-live-match";
import { PredictionWidget } from "./prediction-widget";

export function PredictionsPageView({ matchId }: { matchId: string }) {
  useLiveMatch(matchId);

  return (
    <main id="main-content">
      <PageContainer className="py-6">
        <h1 className="sr-only">Over Predictions</h1>
        <div className="mx-auto max-w-2xl">
          <PredictionWidget matchId={matchId} />
        </div>
      </PageContainer>
    </main>
  );
}
