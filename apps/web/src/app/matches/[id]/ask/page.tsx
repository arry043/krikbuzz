import { Suspense } from "react";
import { AskView } from "@/features/ask/components/ask-view";

export default async function MatchAskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading Ask the Match…</div>}>
      <AskView matchId={id} />
    </Suspense>
  );
}
