import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { Check, Loader2 } from "lucide-react";
import { cn } from "../utilities/cn";

export type ButtonVariant = "primary" | "secondary" | "text" | "danger" | "on-pitch";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--kb-pitch)] text-[var(--kb-on-pitch)] border border-transparent hover:bg-[var(--kb-pitch-hover)] active:shadow-[inset_0_0_0_2px_var(--kb-on-pitch)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
  secondary:
    "bg-[var(--kb-sheet)] text-[var(--kb-ink)] border border-[var(--kb-control)] hover:bg-[var(--kb-wash)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
  text: "bg-transparent text-[var(--kb-link)] underline underline-offset-4 border border-transparent hover:text-[var(--kb-pitch)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
  danger:
    "bg-[var(--kb-live)] text-[var(--kb-on-pitch)] border border-transparent hover:brightness-95 focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
  "on-pitch":
    "bg-[var(--kb-sheet)] text-[var(--kb-pitch)] border border-transparent hover:bg-[var(--kb-wash)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-pitch)]",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
  selected?: boolean;
  asChild?: boolean;
  disabledReason?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      loading = false,
      loadingLabel,
      selected = false,
      disabled = false,
      disabledReason,
      asChild = false,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;
    const buttonClasses = cn(
      "inline-flex min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-2 whitespace-nowrap rounded-[var(--kb-radius-sm,8px)] px-4 text-base leading-[1.2] font-semibold align-middle transition-[colors,transform] duration-100 active:scale-[0.98] motion-reduce:active:scale-100 [&>svg]:block [&>svg]:shrink-0",
      "disabled:cursor-not-allowed disabled:border-[var(--kb-rule)] disabled:bg-[var(--kb-paper)] disabled:text-[var(--kb-secondary)] disabled:active:scale-100",
      VARIANT_CLASSES[variant],
      selected &&
        variant === "secondary" &&
        "bg-[var(--kb-wash)] shadow-[inset_0_0_0_2px_var(--kb-pitch)]",
      className,
    );

    if (asChild) {
      return (
        <Slot
          ref={ref}
          aria-disabled={isDisabled || undefined}
          aria-busy={loading || undefined}
          aria-pressed={selected || undefined}
          title={isDisabled && disabledReason ? disabledReason : props.title}
          className={buttonClasses}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-disabled={isDisabled || undefined}
        aria-busy={loading || undefined}
        aria-pressed={selected || undefined}
        title={isDisabled && disabledReason ? disabledReason : props.title}
        className={buttonClasses}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
        {!loading && selected && variant === "secondary" && (
          <Check className="h-4 w-4 shrink-0 text-[var(--kb-pitch)]" aria-hidden="true" />
        )}
        <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap [&>svg]:block [&>svg]:shrink-0">
          {loading && loadingLabel ? loadingLabel : children}
        </span>
      </button>
    );
  },
);
Button.displayName = "Button";

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  surface?: "paper" | "pitch";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, surface = "paper", className, children, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        className={cn(
          "inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] transition-colors",
          surface === "pitch"
            ? "text-[var(--kb-on-pitch)] hover:bg-[var(--kb-pitch-hover)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-pitch)]"
            : "border border-[var(--kb-rule)] bg-[var(--kb-sheet)] text-[var(--kb-ink)] hover:bg-[var(--kb-wash)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
          "disabled:cursor-not-allowed disabled:text-[var(--kb-secondary)]",
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);
IconButton.displayName = "IconButton";

export interface TextLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  surface?: "paper" | "pitch";
}

export const TextLink = React.forwardRef<HTMLAnchorElement, TextLinkProps>(
  ({ surface = "paper", className, children, ...props }, ref) => (
    <a
      ref={ref}
      className={cn(
        "inline-flex min-h-[44px] items-center underline underline-offset-4 transition-colors",
        surface === "pitch"
          ? "text-[var(--kb-on-pitch)] hover:text-[var(--kb-on-pitch-muted)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-pitch)]"
          : "text-[var(--kb-link)] hover:text-[var(--kb-pitch)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[var(--kb-focus-paper)]",
        className,
      )}
      {...props}
    >
      {children}
    </a>
  ),
);
TextLink.displayName = "TextLink";
