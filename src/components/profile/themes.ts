/** Profile / collection cover palettes (brand-safe, from the design tokens). */
export const PROFILE_THEMES = {
  forest: { label: "Forest", cover: "linear-gradient(135deg,#355b45 0%,#22392b 100%)", text: "#fbfaf5", accent: "#355b45" },
  sage: { label: "Sage", cover: "linear-gradient(135deg,#a9bfa9 0%,#78977b 100%)", text: "#22392b", accent: "#5c7a6a" },
  cream: { label: "Cream", cover: "linear-gradient(135deg,#f5f1e8 0%,#e7e0d0 100%)", text: "#242a25", accent: "#8a6f4d" },
  ink: { label: "Ink", cover: "linear-gradient(135deg,#464c46 0%,#242a25 100%)", text: "#f5f1e8", accent: "#242a25" },
} as const;

export type ThemeKey = keyof typeof PROFILE_THEMES;

export function themeOf(key: string | null | undefined) {
  return PROFILE_THEMES[(key as ThemeKey) in PROFILE_THEMES ? (key as ThemeKey) : "forest"];
}
