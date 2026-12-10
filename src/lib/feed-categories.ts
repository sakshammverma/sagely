/**
 * Feed category taxonomy — the only basis for recap percentages, Explore
 * sections and Room interest matching. Categories are chosen explicitly by
 * users (or inherited from the collection they save into); we never infer
 * sensitive traits from content.
 */
export type FeedCategoryKey =
  | "business"
  | "design"
  | "tech"
  | "humor"
  | "inspiration"
  | "lifestyle"
  | "learning"
  | "culture"
  | "food"
  | "fitness"
  | "relatable"
  | "random";

export const FEED_CATEGORIES: { key: FeedCategoryKey; label: string; short: string; color: string }[] = [
  { key: "business", label: "Startup & Business", short: "Business", color: "#355b45" },
  { key: "design", label: "Design & Creativity", short: "Design", color: "#78977b" },
  { key: "tech", label: "Technology & AI", short: "Tech & AI", color: "#4f6b84" },
  { key: "humor", label: "Humor & Entertainment", short: "Humor", color: "#b8892f" },
  { key: "inspiration", label: "Inspiration & Growth", short: "Inspiration", color: "#8a6f4d" },
  { key: "lifestyle", label: "Lifestyle & Travel", short: "Lifestyle", color: "#a06a52" },
  { key: "learning", label: "Learning & Ideas", short: "Learning", color: "#5c7a6a" },
  { key: "culture", label: "Music & Culture", short: "Culture", color: "#7d5a6e" },
  { key: "food", label: "Food & Cooking", short: "Food", color: "#9a7b3c" },
  { key: "fitness", label: "Sports & Fitness", short: "Fitness", color: "#4d6e5a" },
  { key: "relatable", label: "Things I Relate To", short: "Relatable", color: "#6f7a72" },
  { key: "random", label: "Random Internet Finds", short: "Random", color: "#85877f" },
];

export const CATEGORY_KEYS = FEED_CATEGORIES.map((c) => c.key);

export function categoryMeta(key: string | null | undefined) {
  return FEED_CATEGORIES.find((c) => c.key === key) ?? null;
}

/** Collections offered on first visit to My Feed (user can skip or rename). */
export const SUGGESTED_COLLECTIONS: { name: string; category: FeedCategoryKey; description: string }[] = [
  { name: "My Humor", category: "humor", description: "The stuff that actually made me laugh." },
  { name: "Things That Inspire Me", category: "inspiration", description: "Saved for the days I need a push." },
  { name: "Startup & Business", category: "business", description: "Founders, operators and ideas worth stealing." },
  { name: "Design Inspiration", category: "design", description: "Type, layout, motion — things I wish I'd made." },
  { name: "Things I Relate To", category: "relatable", description: "Felt personally seen." },
  { name: "My Watchlist", category: "learning", description: "Longer videos I want to come back to." },
  { name: "Random Internet Finds", category: "random", description: "No category. Just good." },
];
