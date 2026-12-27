import type { ChatMessage } from "@krikbuzz/contracts";

const AVATAR_PALETTE = [
  "#063E33", // Deep green
  "#0F5C5C", // Teal
  "#3730A3", // Indigo
  "#5B21B6", // Muted purple
  "#92400E", // Warm amber
  "#334155", // Slate
  "#1E40AF", // Muted blue
] as const;

/**
 * Unicode-safe initials extraction (handles Latin, Devanagari, and single-word names).
 */
export function extractInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    const chars = Array.from(parts[0]!);
    return (chars[0] ?? "?").toUpperCase();
  }
  const first = Array.from(parts[0]!)[0] ?? "";
  const last = Array.from(parts[parts.length - 1]!)[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

/**
 * Deterministic accessible background color from stable user ID.
 */
export function getAvatarColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]!;
}

/**
 * Group consecutive messages from the same sender within 2 minutes.
 */
export function shouldGroupWithPrevious(prev: ChatMessage | undefined, curr: ChatMessage): boolean {
  if (!prev || prev.author.id !== curr.author.id) return false;
  const prevTs = Date.parse(prev.createdAt);
  const currTs = Date.parse(curr.createdAt);
  if (Number.isNaN(prevTs) || Number.isNaN(currTs)) return false;
  return currTs - prevTs >= 0 && currTs - prevTs <= 120_000;
}

const draftStore = new Map<string, string>();

export function getChatDraft(matchId: string): string {
  return draftStore.get(matchId) ?? "";
}

export function setChatDraft(matchId: string, value: string): void {
  draftStore.set(matchId, value);
}
