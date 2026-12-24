import type { Metadata } from "next";
import { MatchDirectoryView } from "@/features/live-match/components/match-directory-view";

export const metadata: Metadata = {
  title: "Matches · Krikbuzz Live",
  description: "Live and completed simulated T20 cricket matches.",
};

export default function MatchesDirectoryPage() {
  return <MatchDirectoryView />;
}
