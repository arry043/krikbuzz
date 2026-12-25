import { Suspense } from "react";
import { ChatView } from "@/features/chat/components/chat-view";

export default async function MatchChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading fan chat…</div>}>
      <ChatView matchId={id} />
    </Suspense>
  );
}
