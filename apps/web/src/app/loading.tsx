import { LoadingState, PageContainer } from "@krikbuzz/ui";

export default function Loading() {
  return (
    <PageContainer className="py-12">
      <LoadingState label="Loading Krikbuzz Live" rows={4} />
    </PageContainer>
  );
}
