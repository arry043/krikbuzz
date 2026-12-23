import Link from "next/link";
import { Button, EmptyState, PageContainer } from "@krikbuzz/ui";

export default function NotFound() {
  return (
    <PageContainer className="flex min-h-screen items-center justify-center py-12">
      <div className="w-full max-w-lg">
        <EmptyState
          title="Page not found (404)"
          description="The requested route does not exist in the current PHASE-01 application foundation."
          action={
            <Button variant="primary" asChild>
              <Link href="/">Return Home</Link>
            </Button>
          }
        />
      </div>
    </PageContainer>
  );
}
