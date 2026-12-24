"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DisplayNameSchema, EmailSchema, PasswordSchema } from "@krikbuzz/contracts";
import { Button, FormError, Input, Label, PasswordInput } from "@krikbuzz/ui";

import { useSignup } from "../hooks/use-signup";
import { sanitizeReturnPath } from "../utilities/return-path";
import { AuthError, useRateLimitCountdown } from "./auth-error";

const SignupFormSchema = z
  .object({
    name: DisplayNameSchema,
    email: EmailSchema,
    password: PasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type SignupFormValues = z.infer<typeof SignupFormSchema>;

export interface SignupFormProps {
  returnTo?: string | null;
}

export function SignupForm({ returnTo }: SignupFormProps) {
  const router = useRouter();
  const signup = useSignup();
  const safeReturnTo = sanitizeReturnPath(returnTo, "/");
  const secondsLeft = useRateLimitCountdown(signup.error);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(SignupFormSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const isBusy = isSubmitting || signup.isPending || secondsLeft > 0;

  const onSubmit = async (values: SignupFormValues) => {
    try {
      // Strip frontend-only confirmPassword before sending to POST /api/auth/signup.
      await signup.mutateAsync({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      router.replace(safeReturnTo);
    } catch {
      // Error surfaced cleanly via AuthError
    }
  };

  const loginHref =
    safeReturnTo !== "/" ? `/login?returnTo=${encodeURIComponent(safeReturnTo)}` : "/login";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <AuthError error={signup.error} />

      <div className="space-y-1.5">
        <Label htmlFor="signup-name">Display name</Label>
        <Input
          id="signup-name"
          type="text"
          autoComplete="name"
          placeholder="Arif Khan"
          maxLength={50}
          hasError={Boolean(errors.name)}
          aria-describedby={errors.name ? "signup-name-error" : "signup-name-hint"}
          {...register("name")}
        />
        <p id="signup-name-hint" className="text-xs text-[var(--kb-secondary)]">
          1 to 50 characters. Visible in predictions, leaderboard, and fan chat.
        </p>
        <FormError id="signup-name-error" message={errors.name?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signup-email">Email address</Label>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="fan@example.com"
          hasError={Boolean(errors.email)}
          aria-describedby={errors.email ? "signup-email-error" : undefined}
          {...register("email")}
        />
        <FormError id="signup-email-error" message={errors.email?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signup-password">Password</Label>
        <PasswordInput
          id="signup-password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hasError={Boolean(errors.password)}
          aria-describedby={errors.password ? "signup-password-error" : "signup-password-hint"}
          {...register("password")}
        />
        <p id="signup-password-hint" className="text-xs text-[var(--kb-secondary)]">
          8 to 128 characters. Spaces and Unicode characters are preserved.
        </p>
        <FormError id="signup-password-error" message={errors.password?.message} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="signup-confirm-password">Confirm password</Label>
        <PasswordInput
          id="signup-confirm-password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          hasError={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? "signup-confirm-password-error" : undefined}
          {...register("confirmPassword")}
        />
        <FormError id="signup-confirm-password-error" message={errors.confirmPassword?.message} />
      </div>

      <Button
        type="submit"
        variant="primary"
        loading={signup.isPending}
        loadingLabel="Creating account…"
        disabled={isBusy}
        className="w-full"
      >
        Create account
      </Button>

      <div className="space-y-2 border-t border-[var(--kb-rule)] pt-4 text-center text-sm">
        <p className="text-[var(--kb-secondary)]">
          Already have an account?{" "}
          <Link
            href={loginHref}
            className="font-semibold text-[var(--kb-pitch)] underline underline-offset-4 hover:text-[var(--kb-ink)] focus-visible:outline-[3px] focus-visible:outline-offset-[2px] focus-visible:outline-[var(--kb-focus-paper)]"
          >
            Sign in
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
