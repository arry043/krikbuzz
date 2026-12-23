import * as React from "react";
import { cn } from "../utilities/cn";

export interface BrandMarkProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  variant?: "paper" | "pitch";
  simplified?: boolean;
  label?: string;
}

/**
 * Original Krikbuzz Live vector emblem (DESIGN.md V2.0):
 * 24-unit pitch-green cricket ball with curved white seam and three stitch marks per side.
 */
export function BrandMark({
  size = 24,
  variant = "paper",
  simplified = false,
  label = "Krikbuzz Live",
  className,
  ...props
}: BrandMarkProps) {
  const fill = variant === "pitch" ? "#FFFFFF" : "#073C32";
  const seam = variant === "pitch" ? "#073C32" : "#FFFFFF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn("shrink-0", className)}
      {...props}
    >
      <circle cx="12" cy="12" r="11" fill={fill} />
      <path
        d="M6.2 4.8C9.8 8.9 9.8 15.1 6.2 19.2"
        stroke={seam}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M17.8 4.8C14.2 8.9 14.2 15.1 17.8 19.2"
        stroke={seam}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {!simplified && (
        <>
          <path d="M5.4 8.2L7.3 8.9" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M6.0 12L8.0 12" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M5.4 15.8L7.3 15.1" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M18.6 8.2L16.7 8.9" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M18.0 12L16.0 12" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M18.6 15.8L16.7 15.1" stroke={seam} strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export interface BrandWordmarkProps {
  variant?: "paper" | "pitch";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandWordmark({ variant = "paper", size = "md", className }: BrandWordmarkProps) {
  const sizeClass = size === "lg" ? "text-2xl sm:text-3xl" : size === "sm" ? "text-lg" : "text-xl";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap font-bold tracking-tight",
        sizeClass,
        className,
      )}
    >
      <span className={variant === "pitch" ? "text-[var(--kb-on-pitch)]" : "text-[var(--kb-ink)]"}>
        Krikbuzz{" "}
      </span>
      <span
        className={
          variant === "pitch" ? "text-[var(--kb-on-pitch-muted)]" : "text-[var(--kb-pitch)]"
        }
      >
        Live
      </span>
    </span>
  );
}
