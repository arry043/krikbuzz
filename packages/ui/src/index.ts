import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Approved Krikbuzz Live design tokens (UI_UX_SPECIFICATION.md Section 2)
 */
export const DESIGN_TOKENS = {
  background: "#08111F",
  surface: "#101D30",
  primary: "#B7F34A",
  success: "#16C784",
  secondary: "#4DA3FF",
  prediction: "#FFB547",
  live: "#FF4757",
  text: "#F8FAFC",
  muted: "#94A3B8",
} as const;

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
