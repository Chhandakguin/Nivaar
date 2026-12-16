/**
 * Nivaar font configuration without build-time external font network fetches.
 * Uses locally installed fonts when present on the client device and falls back
 * cleanly to system editorial serif, geometric sans, Devanagari, and Bengali stacks.
 */

export const NIVAAR_FONT_FAMILIES = {
  display: '"Playfair Display", Georgia, "Times New Roman", serif',
  sans: '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Devanagari", "Noto Sans Bengali", "Nirmala UI", sans-serif',
  devanagari:
    '"Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", system-ui, sans-serif',
  bengali:
    '"Noto Sans Bengali", "Nirmala UI", "Kohinoor Bangla", system-ui, sans-serif',
} as const;

export const nivaarFontVariablesClass = "";
