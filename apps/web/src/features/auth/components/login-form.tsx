"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LoginRequestSchema, type LoginRequest } from "@krikbuzz/contracts";
import { Button, FormError, Input, Label, PasswordInput } from "@krikbuzz/ui";

import { useLogin } from "../hooks/use-login";
import { sanitizeReturnPath } from "../utilities/return-path";
import { AuthError, useRateLimitCountdown } from "./auth-error";

export interface LoginFormProps {
  returnTo?: string | null;
}

export function LoginForm({ returnTo }: LoginFormProps) {
  const router = useRouter();
  const login = useLogin();
  const safeReturnTo = sanitizeReturnPath(returnTo, "/");
  const secondsLeft = useRateLimitCountdown(login.error);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const isBusy = isSubmitting || login.isPending || secondsLeft > 0;

  const onSubmit = async (values: LoginRequest) => {
    try {
      await login.mutateAsync(values);
      router.replace(safeReturnTo);
    } catch {
      // Error surfaced cleanly via AuthError
    }
  };

  const signupHref =
    safeReturnTo !== "/" ? `/signup?returnTo=${encodeURIComponent(safeReturnTo)}` : "/signup";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <AuthError error={login.error} />

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email address</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="fan@krikbuzz.test"
          hasError={Boolean(errors.email)}
          aria-describedby={errors.email ? "login-email-error" : undefined}
          {...register("email")}
        />
        <FormError id="login-email-error" message={errors.email?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="login-password">Password</Label>
        <PasswordInput
          id="login-password"
          autoComplete="current-password"
          placeholder="Enter your password"
          hasError={Boolean(errors.password)}
          aria-describedby={errors.password ? "login-password-error" : undefined}
          {...register("password")}
        />
        <FormError id="login-password-error" message={errors.password?.message} />
      </div>

      <Button
        type="submit"
        variant="primary"
        loading={login.isPending}
        loadingLabel="Signing in…"
        disabled={isBusy}
        className="w-full"
      >
        Sign in
      </Button>

      <div className="space-y-2 border-t border-[var(--kb-rule)] pt-4 text-center text-sm">
        <p className="text-[var(--kb-secondary)]">
          New to Krikbuzz Live?{" "}
          <Link
            href={signupHref}
            className="font-semibold text-[var(--kb-pitch)] underline underline-offset-4 hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
          >
            Create an account
          </Link>
        </p>
        <p>
          <Link
            href={safeReturnTo}
            className="inline-flex min-h-[44px] items-center font-medium text-[var(--kb-secondary)] hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
          >
            Continue as guest
          </Link>
        </p>
      </div>
    </form>
  );
}
