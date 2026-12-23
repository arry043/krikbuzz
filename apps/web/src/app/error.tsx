"use client";

import { Button, ErrorState, PageContainer } from "@krikbuzz/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer className="flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-lg">
        <ErrorState
          title="Something went wrong"
          description="An unexpected error occurred while rendering this view. Please try again."
          action={
            <Button variant="primary" onClick={reset}>
              Retry
            </Button>
          }
        />
      </div>
    </PageContainer>
  );
}
