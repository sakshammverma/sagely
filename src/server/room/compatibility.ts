import "server-only";
import { categoryMeta, type FeedCategoryKey } from "@/lib/feed-categories";
import type { Compatibility, ConnectionType } from "@/components/room/types";

/**
 * Explainable compatibility. Every point comes from something both people
 * chose to share: Room interests/hobbies/connection types, the categories of
 * their PUBLIC saves (counted through the privacy gate), and city name.
 * Nothing is inferred about sensitive traits, and private saves are never read.
 */

export type CompatInput = {
  interests: string[];
  hobbies: string[];
  city: string | null;
  /** category → number of public saves */
  publicCategories: Map<string, number>;
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function computeCompatibility(a: CompatInput, b: CompatInput, sharedTypes: ConnectionType[]): Compatibility {
  const reasons: string[] = [];
  let score = 0;

  // Room interests (explicitly picked categories) — up to 30
  const interests = a.interests.filter((i) => b.interests.includes(i));
  if (interests.length) {
    score += Math.min(30, interests.length * 10);
    const labels = interests.slice(0, 3).map((k) => categoryMeta(k)?.short ?? k);
    reasons.push(`You’re both into ${listify(labels)}`);
  }

  // Hobbies (free tags, case-insensitive) — up to 20
  const bh = new Set(b.hobbies.map(norm));
  const hobbies = a.hobbies.filter((h) => bh.has(norm(h)));
  if (hobbies.length) {
    score += Math.min(20, hobbies.length * 10);
    reasons.push(`Shared hobbies: ${listify(hobbies.slice(0, 3))}`);
  }

  // What they publicly save — overlap of category distributions — up to 30
  const shared = sharedPublicCategories(a.publicCategories, b.publicCategories);
  if (shared.overlap > 0) {
    score += Math.round(shared.overlap * 30);
    const top = shared.top.slice(0, 2).map((k) => categoryMeta(k)?.label ?? k);
    if (top.length) reasons.push(`You both publicly save ${listify(top)} reels`);
  }

  // Connection goals — up to 15
  if (sharedTypes.length) {
    score += Math.min(15, sharedTypes.length * 8);
    reasons.push(`Both open to ${listify(sharedTypes.map((t) => t))}`);
  }

  // Same city (city name only — never distance) — 5
  if (a.city && b.city && norm(a.city) === norm(b.city)) {
    score += 5;
    reasons.push(`Both in ${b.city.trim()}`);
  }

  return { score: Math.max(0, Math.min(100, score)), reasons };
}

/** Overlap (0–1) of two category histograms + the categories both have, strongest first. */
export function sharedPublicCategories(a: Map<string, number>, b: Map<string, number>) {
  const ta = total(a);
  const tb = total(b);
  if (!ta || !tb) return { overlap: 0, top: [] as FeedCategoryKey[] };
  let overlap = 0;
  const both: { k: string; w: number }[] = [];
  for (const [k, n] of a) {
    const m = b.get(k);
    if (!m) continue;
    const w = Math.min(n / ta, m / tb);
    overlap += w;
    both.push({ k, w });
  }
  both.sort((x, y) => y.w - x.w);
  return { overlap: Math.min(1, overlap), top: both.map((x) => x.k as FeedCategoryKey) };
}

function total(m: Map<string, number>) {
  let t = 0;
  for (const v of m.values()) t += v;
  return t;
}

function listify(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
