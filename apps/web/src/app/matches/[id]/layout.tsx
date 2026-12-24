import type { ReactNode } from "react";
import { MatchShell } from "@/features/live-match/components/match-shell";

export default async function MatchLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MatchShell matchId={id}>{children}</MatchShell>;
}
