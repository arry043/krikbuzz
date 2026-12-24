"use client";

import { useState } from "react";
import { cn } from "@krikbuzz/ui";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return "KB";
  if (parts.length === 1) {
    return Array.from(parts[0]!).slice(0, 2).join("").toUpperCase();
  }
  const first = Array.from(parts[0]!)[0] ?? "";
  const last = Array.from(parts[parts.length - 1]!)[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface UserAvatarProps {
  name: string;
  avatar?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
} as const;

export function UserAvatar({ name, avatar, size = "md", className }: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = isSafeHttpUrl(avatar) && !imgFailed;
  const initials = getInitials(name);

  if (showImage) {
    return (
      <img
        src={avatar}
        alt={`${name} avatar`}
        onError={() => setImgFailed(true)}
        className={cn(
          "inline-block shrink-0 rounded-full border border-[var(--kb-rule)] object-cover bg-[var(--kb-paper)]",
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--kb-pitch)] font-bold tracking-wide text-[var(--kb-on-pitch)]",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
