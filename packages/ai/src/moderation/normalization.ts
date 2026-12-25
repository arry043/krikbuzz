const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u00AD]/g;

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

/**
 * Normalizes chat text for multilingual moderation pre-checks:
 * - NFKC Unicode normalization
 * - Removes zero-width obfuscation characters
 * - Lowercases and maps common leetspeak characters
 * - Collapses 3+ repeated characters to 2 (e.g., "fuuuuck" -> "fuuck")
 * - Returns both spaced and separator-stripped forms
 */
export function normalizeModerationText(input: string): {
  cleaned: string;
  compact: string;
} {
  const nfkc = input.normalize("NFKC").replace(ZERO_WIDTH_RE, "").toLowerCase();
  let mapped = "";
  for (const ch of nfkc) {
    mapped += LEET_MAP[ch] ?? ch;
  }
  const collapsed = mapped.replace(/(.)\1{2,}/g, "$1$1");
  const cleaned = collapsed.replace(/\s+/g, " ").trim();
  const compact = collapsed.replace(/[\s._\-*~`'"|]+/g, "");
  return { cleaned, compact };
}
