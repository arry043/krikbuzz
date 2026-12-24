import { Suspense } from "react";
import { CommentaryView } from "@/features/live-match/components/commentary-view";

export default async function MatchCommentaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading commentary…</div>}>
      <CommentaryView matchId={id} />
    </Suspense>
  );
}
