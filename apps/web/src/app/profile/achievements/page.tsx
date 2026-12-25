import { Suspense } from "react";
import { PersonalAnalyticsView } from "@/features/predictions/components/personal-analytics-view";

export default function ProfileAchievementsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading achievements…</div>}>
      <PersonalAnalyticsView mode="achievements" />
    </Suspense>
  );
}
