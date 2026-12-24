import type { Metadata } from "next";
import { AuthLayout, LoginForm } from "@/features/auth";

export const metadata: Metadata = {
  title: "Sign in — Krikbuzz Live",
  description: "Sign in to Krikbuzz Live to predict the next over and join the conversation.",
};

interface LoginPageProps {
  searchParams: Promise<{ returnTo?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <AuthLayout
      sectionLabel="Fan Account"
      heading="Welcome back"
      subheading="Sign in to predict the next over and join the conversation."
    >
      <LoginForm returnTo={params.returnTo ?? null} />
    </AuthLayout>
  );
}
