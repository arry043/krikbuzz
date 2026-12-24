"use client";

import { Button, EmptyState, PageContainer } from "@krikbuzz/ui";

export default function MatchError({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageContainer className="py-10">
      <EmptyState
        title="Unable to load match centre"
        description="Something went wrong while rendering this match view."
        action={
          <Button variant="primary" onClick={reset}>
            Retry
          </Button>
        }
      />
    </PageContainer>
  );
}
