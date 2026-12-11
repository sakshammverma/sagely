import "server-only";
import { and, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import { categoryMeta, type FeedCategoryKey } from "@/lib/feed-categories";
import { getDb, rowsOf, schema } from "../db";
import { ApiError } from "../http";
import { bookmarkPublic, ownerVisible, recapPublic } from "./visibility";

/**
 * Weekly Feed Recap ("Your Week in Reels").
 *
 * WEEK BOUNDARIES
 *   A week is Monday..Sunday in the *user's* local calendar. The client sends
 *   `weekStart` (the local Monday, YYYY-MM-DD) and `tzOffsetMinutes`
 *   (`new Date().getTimezoneOffset()`, i.e. UTC − local, e.g. −330 for IST).
 *   - Daily Feed Logs carry their own `local_date`, so they're matched exactly.
 *   - Saves only have a UTC `saved_at`; local midnight of day D is
 *     Date.UTC(D) + offset minutes, so the window is
 *     [Monday 00:00 local, next Monday 00:00 local) converted to UTC.
 *   The offset used is stored in the snapshot so refreshes are consistent.
 *
 * DATA
 *   Every number is computed from the user's real rows. No activity → no recap
 *   (the API returns an honest empty state instead of a card full of zeros).
 *
 * PRIVACY (at render time, every view)
 *   - Items deleted since the snapshot are dropped.
 *   - Items the owner hid in this recap, or hid on their profile
 *     (`reel_bookmarks.hidden`), never appear on cards or pages.
 *   - The public view (anyone but the owner, or the owner's "public preview")
 *     additionally shows only items that pass the privacy gate
 *     (`bookmarkPublic`: in ≥1 public collection). Top creators are derived
 *     from those visible items only. Category percentages are aggregate
 *     counts over the shareable items and contain no titles.
 *   - The AI summary is shown publicly only if every item it mentioned is still
 *     publicly visible.
 *   - showIdentity=false strips name / username / avatar everywhere.
 */

export const RECAP_THEMES = ["forest", "cream", "sage", "ink"] as const;
export type RecapTheme = (typeof RECAP_THEMES)[number];

export type RecapItem = {
  bookmarkId: string;
  title: string | null;
  creatorName: string | null;
  platform: "youtube" | "instagram";
  url: string;
  thumbnailUrl: string | null;
  category: FeedCategoryKey | null;
  /** Times logged in the Daily Feed Log this week */
  logCount: number;
  /** Saved (bookmarked) during this week */
  savedThisWeek: boolean;
};

export type RecapData = {
  version: 1;
  weekStart: string;
  weekEnd: string;
  tzOffsetMinutes: number;
  computedAt: string;
  totals: {
    saves: number;
    logs: number;
    /** distinct reels touched (saved or logged) */
    items: number;
    activeDays: number;
    collectionsCreated: number;
    collectionsUpdated: number;
  };
  days: { date: string; saves: number; logs: number }[];
  longestStreak: number;
  /** Consecutive active days ending on the week's last day (or today, for the current week). */
  streakAtEnd: number;
  items: RecapItem[];
  /** bookmark ids the stored AI summary referred to */
  summaryBasis?: string[];
};

export type CategoryStat = { key: FeedCategoryKey | null; label: string; short: string; color: string; count: number; pct: number };
export type CreatorStat = { name: string; platform: "youtube" | "instagram"; count: number };

export type RecapView = {
  id: string;
  weekStart: string;
  weekEnd: string;
  mode: "owner" | "public";
  theme: RecapTheme;
  visibility: "private" | "public";
  showIdentity: boolean;
  identity: { username: string; displayName: string; avatarMediaId: string | null } | null;
  totals: RecapData["totals"];
  days: (RecapData["days"][number] & { weekday: string })[];
  mostActiveDay: { date: string; weekday: string; count: number } | null;
  longestStreak: number;
  streakAtEnd: number;
  categories: CategoryStat[];
  topCreators: CreatorStat[];
  /** Ranked standout items (already privacy-filtered for this mode) */
  items: RecapItem[];
  personality: { title: string; line: string };
  summary: string | null;
  updatedAt: string;
};

export type ManagedItem = RecapItem & { hiddenInRecap: boolean; hiddenOnProfile: boolean; isPublic: boolean };

type RecapRow = typeof schema.weeklyFeedRecaps.$inferSelect;

/* ── Date helpers ─────────────────────────────────────────── */

const DAY = 864e5;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseDate(d: string) {
  const [y, m, dd] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, dd);
}
function fmt(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}
export function addDays(d: string, n: number) {
  return fmt(parseDate(d) + n * DAY);
}
export function weekdayOf(d: string) {
  return WEEKDAYS[new Date(parseDate(d)).getUTCDay()];
}
export function isMonday(d: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(parseDate(d)) && new Date(parseDate(d)).getUTCDay() === 1;
}
/** Local calendar date for a UTC instant, given getTimezoneOffset() minutes. */
export function localDateOf(instant: Date | number, tzOffsetMinutes: number) {
  const ms = typeof instant === "number" ? instant : instant.getTime();
  return fmt(ms - tzOffsetMinutes * 60_000);
}
export function localToday(tzOffsetMinutes: number) {
  return localDateOf(Date.now(), tzOffsetMinutes);
}
export function mondayOf(d: string) {
  const dow = new Date(parseDate(d)).getUTCDay(); // 0 = Sun
  return addDays(d, dow === 0 ? -6 : 1 - dow);
}
/** UTC instant of local midnight at the start of `d`. */
function localMidnightUtc(d: string, tzOffsetMinutes: number) {
  return new Date(parseDate(d) + tzOffsetMinutes * 60_000);
}

export function clampOffset(n: unknown) {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.max(-14 * 60, Math.min(14 * 60, v)) : 0;
}

/* ── Computation ──────────────────────────────────────────── */

const MAX_ITEMS = 400;

export async function computeRecap(ownerId: string, weekStart: string, tzOffsetMinutes: number): Promise<RecapData | null> {
  const db = await getDb();
  const weekEnd = addDays(weekStart, 6);
  const fromUtc = localMidnightUtc(weekStart, tzOffsetMinutes);
  const toUtc = localMidnightUtc(addDays(weekStart, 7), tzOffsetMinutes);

  const [saved, logs] = await Promise.all([
    db
      .select({ id: schema.reelBookmarks.id, savedAt: schema.reelBookmarks.savedAt })
      .from(schema.reelBookmarks)
      .where(
        and(
          eq(schema.reelBookmarks.ownerId, ownerId),
          gte(schema.reelBookmarks.savedAt, fromUtc),
          lt(schema.reelBookmarks.savedAt, toUtc),
        ),
      ),
    db
      .select({ bookmarkId: schema.dailyFeedLogs.bookmarkId, localDate: schema.dailyFeedLogs.localDate })
      .from(schema.dailyFeedLogs)
      .where(
        and(
          eq(schema.dailyFeedLogs.ownerId, ownerId),
          gte(schema.dailyFeedLogs.localDate, weekStart),
          lte(schema.dailyFeedLogs.localDate, weekEnd),
        ),
      ),
  ]);

  if (saved.length === 0 && logs.length === 0) return null;

  // Per-day counts
  const days = Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekStart, i), saves: 0, logs: 0 }));
  const dayIdx = new Map(days.map((d, i) => [d.date, i]));
  for (const s of saved) {
    const i = dayIdx.get(localDateOf(s.savedAt, tzOffsetMinutes));
    if (i !== undefined) days[i].saves++;
  }
  const logCount = new Map<string, number>();
  for (const l of logs) {
    const i = dayIdx.get(l.localDate);
    if (i !== undefined) days[i].logs++;
    logCount.set(l.bookmarkId, (logCount.get(l.bookmarkId) ?? 0) + 1);
  }
  const savedIds = new Set(saved.map((s) => s.id));
  const ids = [...new Set([...savedIds, ...logCount.keys()])];

  // Item details (bookmark + reel metadata)
  const rows = ids.length
    ? await db
        .select({ b: schema.reelBookmarks, r: schema.reels })
        .from(schema.reelBookmarks)
        .innerJoin(schema.reels, eq(schema.reels.id, schema.reelBookmarks.reelId))
        .where(and(eq(schema.reelBookmarks.ownerId, ownerId), inArray(schema.reelBookmarks.id, ids)))
    : [];
  const items: RecapItem[] = rows.map(({ b, r }) => ({
    bookmarkId: b.id,
    title: b.customTitle || r.title || null,
    creatorName: r.creatorName,
    platform: r.platform as RecapItem["platform"],
    url: r.normalizedUrl,
    thumbnailUrl: r.thumbnailUrl,
    category: categoryMeta(b.category) ? (b.category as FeedCategoryKey) : null,
    logCount: logCount.get(b.id) ?? 0,
    savedThisWeek: savedIds.has(b.id),
  }));
  items.sort(rankItems);

  // Collections touched this week
  const [coll] = rowsOf<{ created: number; updated: number }>(
    await db.execute(sql`
      select
        count(*) filter (where created_at >= ${fromUtc.toISOString()} and created_at < ${toUtc.toISOString()})::int as created,
        count(*) filter (where created_at < ${fromUtc.toISOString()}
                           and updated_at >= ${fromUtc.toISOString()} and updated_at < ${toUtc.toISOString()})::int as updated
      from collections where owner_id = ${ownerId}`),
  );

  // Streaks — active day = at least one save or log
  const today = localToday(tzOffsetMinutes);
  const streakEnd = weekEnd < today ? weekEnd : today;
  const historyFrom = addDays(streakEnd, -400);
  const [histLogs, histSaves] = await Promise.all([
    db
      .selectDistinct({ d: schema.dailyFeedLogs.localDate })
      .from(schema.dailyFeedLogs)
      .where(
        and(
          eq(schema.dailyFeedLogs.ownerId, ownerId),
          gte(schema.dailyFeedLogs.localDate, historyFrom),
          lte(schema.dailyFeedLogs.localDate, streakEnd),
        ),
      ),
    db
      .select({ t: schema.reelBookmarks.savedAt })
      .from(schema.reelBookmarks)
      .where(
        and(
          eq(schema.reelBookmarks.ownerId, ownerId),
          gte(schema.reelBookmarks.savedAt, localMidnightUtc(historyFrom, tzOffsetMinutes)),
          lt(schema.reelBookmarks.savedAt, localMidnightUtc(addDays(streakEnd, 1), tzOffsetMinutes)),
        ),
      ),
  ]);
  const active = new Set<string>([...histLogs.map((r) => r.d), ...histSaves.map((r) => localDateOf(r.t, tzOffsetMinutes))]);
  let streakAtEnd = 0;
  for (let d = streakEnd; active.has(d); d = addDays(d, -1)) streakAtEnd++;
  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    run = d.saves + d.logs > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  return {
    version: 1,
    weekStart,
    weekEnd,
    tzOffsetMinutes,
    computedAt: new Date().toISOString(),
    totals: {
      saves: saved.length,
      logs: logs.length,
      items: ids.length,
      activeDays: days.filter((d) => d.saves + d.logs > 0).length,
      collectionsCreated: Number(coll?.created ?? 0),
      collectionsUpdated: Number(coll?.updated ?? 0),
    },
    days,
    longestStreak,
    streakAtEnd,
    items: items.slice(0, MAX_ITEMS),
  };
}

function rankItems(a: RecapItem, b: RecapItem) {
  return b.logCount - a.logCount || Number(b.savedThisWeek) - Number(a.savedThisWeek) || (a.title ?? "~").localeCompare(b.title ?? "~");
}

/** Create or refresh the snapshot for a week. Returns null when the week has no activity. */
export async function upsertRecap(ownerId: string, weekStart: string, tzOffsetMinutes: number) {
  const db = await getDb();
  const existing = await db.query.weeklyFeedRecaps.findFirst({
    where: and(eq(schema.weeklyFeedRecaps.ownerId, ownerId), eq(schema.weeklyFeedRecaps.weekStart, weekStart)),
  });
  if (existing && !canRefresh(existing)) return { recap: existing, refreshed: false as const };

  const tz = existing ? (existing.data as RecapData).tzOffsetMinutes : tzOffsetMinutes;
  const data = await computeRecap(ownerId, weekStart, tz);
  if (!data) {
    // Activity was removed since the last snapshot: keep nothing that's no longer true.
    if (existing) await db.delete(schema.weeklyFeedRecaps).where(eq(schema.weeklyFeedRecaps.id, existing.id));
    return { recap: null, refreshed: false as const };
  }
  if (existing) {
    const prev = existing.data as RecapData;
    data.summaryBasis = prev.summaryBasis;
    const [row] = await db
      .update(schema.weeklyFeedRecaps)
      .set({ data })
      .where(eq(schema.weeklyFeedRecaps.id, existing.id))
      .returning();
    return { recap: row, refreshed: true as const };
  }
  const [row] = await db
    .insert(schema.weeklyFeedRecaps)
    .values({ ownerId, weekStart, data })
    .onConflictDoUpdate({ target: [schema.weeklyFeedRecaps.ownerId, schema.weeklyFeedRecaps.weekStart], set: { data } })
    .returning();
  return { recap: row, refreshed: true as const };
}

/**
 * Snapshots can be refreshed while the week is still running, plus one final
 * refresh if the last snapshot was taken before the week ended.
 */
export function canRefresh(row: RecapRow) {
  const d = row.data as RecapData;
  const endUtc = localMidnightUtc(addDays(d.weekStart, 7), d.tzOffsetMinutes);
  return Date.now() < endUtc.getTime() || new Date(d.computedAt).getTime() < endUtc.getTime();
}

/* ── Loading with access control ──────────────────────────── */

type Identity = { username: string; displayName: string; avatarMediaId: string | null };

/**
 * Load a recap for a viewer. Owner → owner mode. Anyone else → public mode,
 * only if the recap is public, the owner allows public recaps and the owner's
 * profile is visible to this viewer (not private, not suspended, no block).
 */
export async function loadRecapForViewer(id: string, viewerId: string | null) {
  const db = await getDb();
  const row = await db.query.weeklyFeedRecaps.findFirst({ where: eq(schema.weeklyFeedRecaps.id, id) });
  if (!row) return null;
  const isOwner = viewerId === row.ownerId;
  if (!isOwner) {
    const [ok] = rowsOf<{ ok: boolean }>(
      await db.execute(
        sql`select (${recapPublic(sql`${row.visibility}`, sql`${row.ownerId}`)} and ${ownerVisible(sql`${row.ownerId}`, viewerId)}) as ok`,
      ),
    );
    if (!ok?.ok) return null;
  }
  const profile = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, row.ownerId) });
  const identity: Identity | null = profile
    ? { username: profile.username, displayName: profile.displayName, avatarMediaId: profile.avatarMediaId }
    : null;
  return { row, isOwner, identity };
}

/** Owner-only fetch (for PATCH/DELETE/summary/asset). */
export async function loadOwnRecap(id: string, ownerId: string) {
  const db = await getDb();
  const row = await db.query.weeklyFeedRecaps.findFirst({
    where: and(eq(schema.weeklyFeedRecaps.id, id), eq(schema.weeklyFeedRecaps.ownerId, ownerId)),
  });
  if (!row) throw new ApiError("not_found", "That recap doesn’t exist.");
  return row;
}

/* ── Rendering (privacy filtering happens here) ───────────── */

async function itemFlags(ownerId: string, ids: string[]) {
  if (!ids.length) return new Map<string, { hidden: boolean; isPublic: boolean }>();
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.reelBookmarks.id,
      hidden: schema.reelBookmarks.hidden,
      isPublic: sql<boolean>`${bookmarkPublic(schema.reelBookmarks.id, schema.reelBookmarks.hidden)}`,
    })
    .from(schema.reelBookmarks)
    .where(and(eq(schema.reelBookmarks.ownerId, ownerId), inArray(schema.reelBookmarks.id, ids)));
  return new Map(rows.map((r) => [r.id, { hidden: r.hidden, isPublic: Boolean(r.isPublic) }]));
}

/** All snapshot items with their current flags — owner management UI only. */
export async function managedItems(row: RecapRow): Promise<ManagedItem[]> {
  const data = row.data as RecapData;
  const flags = await itemFlags(row.ownerId, data.items.map((i) => i.bookmarkId));
  const hidden = new Set(row.hiddenBookmarkIds);
  return data.items
    .filter((i) => flags.has(i.bookmarkId))
    .map((i) => {
      const f = flags.get(i.bookmarkId)!;
      return { ...i, hiddenInRecap: hidden.has(i.bookmarkId), hiddenOnProfile: f.hidden, isPublic: f.isPublic };
    });
}

export async function buildView(row: RecapRow, mode: "owner" | "public", identity: Identity | null): Promise<RecapView> {
  const data = row.data as RecapData;
  const flags = await itemFlags(row.ownerId, data.items.map((i) => i.bookmarkId));
  const hidden = new Set(row.hiddenBookmarkIds);

  // Shareable = still exists, not hidden in this recap, not hidden on profile.
  const shareable = data.items.filter((i) => {
    const f = flags.get(i.bookmarkId);
    return f && !f.hidden && !hidden.has(i.bookmarkId);
  });
  const visible = mode === "owner" ? shareable : shareable.filter((i) => flags.get(i.bookmarkId)!.isPublic);

  const categories = categoryStats(shareable);
  const topCreators = creatorStats(visible);
  const days = data.days.map((d) => ({ ...d, weekday: weekdayOf(d.date) }));
  const best = days.reduce<(typeof days)[number] | null>((m, d) => (d.saves + d.logs > (m ? m.saves + m.logs : 0) ? d : m), null);

  // Public summary only if every item it was based on is still publicly visible.
  let summary = row.summary;
  if (summary && mode === "public") {
    const basis = data.summaryBasis ?? [];
    const ok = basis.every((id) => {
      const f = flags.get(id);
      return f && f.isPublic && !f.hidden && !hidden.has(id);
    });
    if (!ok) summary = null;
  }

  return {
    id: row.id,
    weekStart: data.weekStart,
    weekEnd: data.weekEnd,
    mode,
    theme: (RECAP_THEMES as readonly string[]).includes(row.theme) ? (row.theme as RecapTheme) : "forest",
    visibility: row.visibility === "public" ? "public" : "private",
    showIdentity: row.showIdentity,
    identity: row.showIdentity ? identity : null,
    totals: data.totals,
    days,
    mostActiveDay: best ? { date: best.date, weekday: best.weekday, count: best.saves + best.logs } : null,
    longestStreak: data.longestStreak,
    streakAtEnd: data.streakAtEnd,
    categories,
    topCreators,
    items: visible.slice(0, 12),
    personality: personalityFor(categories),
    summary,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function categoryStats(items: RecapItem[]): CategoryStat[] {
  const counts = new Map<FeedCategoryKey | null, number>();
  for (const i of items) counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
  const total = items.length;
  if (!total) return [];
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  // Largest-remainder rounding so percentages add up to exactly 100.
  const raw = entries.map(([, c]) => (c / total) * 100);
  const floors = raw.map(Math.floor);
  let rest = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - floors[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (rest <= 0) break;
    floors[i]++;
    rest--;
  }
  return entries.map(([key, count], i) => {
    const meta = categoryMeta(key);
    return {
      key,
      label: meta?.label ?? "Uncategorized",
      short: meta?.short ?? "Uncategorized",
      color: meta?.color ?? "#b9b8ae",
      count,
      pct: floors[i],
    };
  });
}

function creatorStats(items: RecapItem[]): CreatorStat[] {
  const m = new Map<string, CreatorStat>();
  for (const i of items) {
    if (!i.creatorName) continue;
    const k = `${i.platform}:${i.creatorName}`;
    const cur = m.get(k) ?? { name: i.creatorName, platform: i.platform, count: 0 };
    cur.count++;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 3);
}

/* ── Feed personality (deterministic, from explicit categories only) ── */

const NOUN: Record<FeedCategoryKey, string> = {
  business: "Builder",
  design: "Aesthete",
  tech: "Tinkerer",
  humor: "Jester",
  inspiration: "Dreamer",
  lifestyle: "Wanderer",
  learning: "Scholar",
  culture: "Tastemaker",
  food: "Gourmand",
  fitness: "Mover",
  relatable: "Observer",
  random: "Explorer",
};
const ADJ: Record<FeedCategoryKey, string> = {
  business: "Ambitious",
  design: "Stylish",
  tech: "Curious",
  humor: "Playful",
  inspiration: "Hopeful",
  lifestyle: "Restless",
  learning: "Studious",
  culture: "Rhythmic",
  food: "Hungry",
  fitness: "Energetic",
  relatable: "Knowing",
  random: "Wildcard",
};

export function personalityFor(categories: CategoryStat[]): { title: string; line: string } {
  const known = categories.filter((c): c is CategoryStat & { key: FeedCategoryKey } => c.key !== null);
  if (!known.length) {
    return { title: "The Eclectic Collector", line: "Your saves this week didn’t have categories yet — tag them for a sharper recap." };
  }
  const [top, second] = known;
  const distinct = known.length;
  if (distinct >= 5 && top.pct < 35) {
    return { title: `The ${ADJ[top.key]} Polymath`, line: `${distinct} different corners of the internet, led by ${top.short} at ${top.pct}%.` };
  }
  if (!second || top.pct >= 70) {
    return { title: `The Devoted ${NOUN[top.key]}`, line: `${top.pct}% ${top.short}. You know what you like.` };
  }
  return {
    title: `The ${ADJ[second.key]} ${NOUN[top.key]}`,
    line: `Mostly ${top.short} (${top.pct}%), with a strong streak of ${second.short} (${second.pct}%).`,
  };
}

/* ── Weeks with activity (for the picker) ─────────────────── */

export async function activeWeeks(ownerId: string, tzOffsetMinutes: number, weeks = 12) {
  const db = await getDb();
  const today = localToday(tzOffsetMinutes);
  const from = addDays(mondayOf(today), -7 * (weeks - 1));
  const [logs, saves] = await Promise.all([
    db
      .select({ d: schema.dailyFeedLogs.localDate })
      .from(schema.dailyFeedLogs)
      .where(and(eq(schema.dailyFeedLogs.ownerId, ownerId), gte(schema.dailyFeedLogs.localDate, from))),
    db
      .select({ t: schema.reelBookmarks.savedAt })
      .from(schema.reelBookmarks)
      .where(and(eq(schema.reelBookmarks.ownerId, ownerId), gte(schema.reelBookmarks.savedAt, localMidnightUtc(from, tzOffsetMinutes)))),
  ]);
  const m = new Map<string, { weekStart: string; saves: number; logs: number }>();
  const bump = (d: string, k: "saves" | "logs") => {
    const w = mondayOf(d);
    const cur = m.get(w) ?? { weekStart: w, saves: 0, logs: 0 };
    cur[k]++;
    m.set(w, cur);
  };
  logs.forEach((l) => bump(l.d, "logs"));
  saves.forEach((s) => bump(localDateOf(s.t, tzOffsetMinutes), "saves"));
  return { currentWeek: mondayOf(today), weeks: [...m.values()].sort((a, b) => b.weekStart.localeCompare(a.weekStart)) };
}
