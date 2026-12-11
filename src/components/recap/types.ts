// Type-only re-exports of the server recap shapes (erased at build time).
import type { OwnerRecapPayload, ClientRecapView } from "@/server/social/recap-api";
import type { CardName } from "@/server/social/recap-cards";
import type { ManagedItem, RecapTheme } from "@/server/social/recap";

export type { OwnerRecapPayload, ClientRecapView, CardName, ManagedItem, RecapTheme };

export type RecapListResponse = {
  currentWeek: string;
  activeWeeks: { weekStart: string; saves: number; logs: number }[];
  recaps: {
    id: string;
    weekStart: string;
    visibility: "private" | "public";
    totals: { saves: number; logs: number; items: number; activeDays: number };
    updatedAt: string;
  }[];
};

export const CARD_LABELS: Record<CardName, string> = {
  overview: "Overview",
  categories: "Categories",
  saves: "Standout saves",
  personality: "Feed personality",
  summary: "AI summary",
};

export const THEMES: { id: RecapTheme; label: string; bg: string; fg: string }[] = [
  { id: "forest", label: "Forest", bg: "#355B45", fg: "#F5F1E8" },
  { id: "cream", label: "Cream", bg: "#F5F1E8", fg: "#242A25" },
  { id: "sage", label: "Sage", bg: "#DCE6D8", fg: "#1F3A2B" },
  { id: "ink", label: "Ink", bg: "#242A25", fg: "#F5F1E8" },
];

export function weekLabel(weekStart: string, currentWeek: string) {
  if (weekStart === currentWeek) return "This week";
  const prev = new Date(`${currentWeek}T00:00:00Z`);
  prev.setUTCDate(prev.getUTCDate() - 7);
  if (weekStart === prev.toISOString().slice(0, 10)) return "Last week";
  return rangeLabel(weekStart);
}

export function rangeLabel(weekStart: string) {
  const s = new Date(`${weekStart}T00:00:00Z`);
  const e = new Date(s);
  e.setUTCDate(e.getUTCDate() + 6);
  const mo = (d: Date) => d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return s.getUTCMonth() === e.getUTCMonth()
    ? `${mo(s)} ${s.getUTCDate()} – ${e.getUTCDate()}`
    : `${mo(s)} ${s.getUTCDate()} – ${mo(e)} ${e.getUTCDate()}`;
}
