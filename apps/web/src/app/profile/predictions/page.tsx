import { Suspense } from "react";
import { PersonalAnalyticsView } from "@/features/predictions/components/personal-analytics-view";

export default function ProfilePredictionsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading predictions…</div>}>
      <PersonalAnalyticsView mode="predictions" />
    </Suspense>
  );
}
