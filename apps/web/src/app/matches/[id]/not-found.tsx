import Link from "next/link";
import { EmptyState, PageContainer } from "@krikbuzz/ui";

export default function MatchNotFound() {
  return (
    <PageContainer className="py-10">
      <EmptyState
        title="Match not found"
        description="The requested match identifier does not exist."
        action={
          <Link
            href="/matches"
            className="inline-flex min-h-[38px] items-center rounded-[var(--kb-radius-sm)] bg-[var(--kb-pitch)] px-4 text-sm font-semibold text-white"
          >
            Browse Matches
          </Link>
        }
      />
    </PageContainer>
  );
}
