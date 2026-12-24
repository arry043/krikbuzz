import type { Metadata } from "next";
import { AuthLayout, SignupForm } from "@/features/auth";

export const metadata: Metadata = {
  title: "Create account — Krikbuzz Live",
  description: "Join Krikbuzz Live to make predictions, earn points, and chat with fellow fans.",
};

interface SignupPageProps {
  searchParams: Promise<{ returnTo?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  return (
    <AuthLayout
      sectionLabel="New Membership"
      heading="Join Krikbuzz Live"
      subheading="Make predictions, earn points and chat with fellow fans."
    >
      <SignupForm returnTo={params.returnTo ?? null} />
    </AuthLayout>
  );
}
