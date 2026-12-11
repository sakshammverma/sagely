import "server-only";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import type { FeedLogDTO, FeedStatsDTO } from "@/components/feed/types";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import { getDb, schema } from "../db";
import { ApiError } from "../http";
import { hydrate } from "./bookmarks";

const L = schema.dailyFeedLogs;
const B = schema.reelBookmarks;
const R = schema.reels;

/* ── Date helpers (YYYY-MM-DD, calendar arithmetic in UTC) ─── */

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing `date`. */
export function weekStart(date: string) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sun
  return addDays(date, -((dow + 6) % 7));
}

/** Current streak (ending today, or yesterday if nothing logged yet today) + longest run. */
export function streaks(sortedDates: string[], today: string) {
  const set = new Set(sortedDates);
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sortedDates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

/* ── Logs ──────────────────────────────────────────────────── */

export async function listLogs(ownerId: string, from: string, to: string): Promise<FeedLogDTO[]> {
  if (from > to) throw new ApiError("invalid_request", "`from` must be on or before `to`.");
  if (addDays(from, 400) < to) throw new ApiError("invalid_request", "Ask for at most about a year of logs at a time.");
  const db = await getDb();
  const rows = await db
    .select({ l: L, b: B, r: R })
    .from(L)
    .innerJoin(B, eq(B.id, L.bookmarkId))
    .innerJoin(R, eq(R.id, B.reelId))
    .where(and(eq(L.ownerId, ownerId), gte(L.localDate, from), lte(L.localDate, to)))
    .orderBy(desc(L.localDate), desc(L.loggedAt))
    .limit(500);
  const reels = await hydrate(rows.map(({ b, r }) => ({ b, r })));
  return rows.map(({ l }, i) => ({
    id: l.id,
    localDate: l.localDate,
    loggedAt: l.loggedAt.toISOString(),
    reaction: l.reaction,
    reel: reels[i],
  }));
}

export async function deleteLog(ownerId: string, id: string) {
  const db = await getDb();
  const res = await db
    .delete(L)
    .where(and(eq(L.id, id), eq(L.ownerId, ownerId)))
    .returning({ id: L.id });
  if (!res.length) throw new ApiError("not_found", "That log entry doesn’t exist.");
}

/* ── Stats ─────────────────────────────────────────────────── */

export async function feedStats(ownerId: string, today: string): Promise<FeedStatsDTO> {
  const db = await getDb();
  const since = addDays(today, -370);

  const days = (
    await db
      .select({ date: L.localDate, count: sql<number>`count(*)`.mapWith(Number) })
      .from(L)
      .where(eq(L.ownerId, ownerId))
      .groupBy(L.localDate)
      .orderBy(L.localDate)
  ).map((d) => ({ date: d.date, count: d.count }));

  const { current, longest } = streaks(
    days.map((d) => d.date),
    today,
  );
  const ws = weekStart(today);

  const [counts] = await db
    .select({
      totalSaves: sql<number>`count(*)`.mapWith(Number),
      savesLast7Days: sql<number>`count(*) filter (where ${B.savedAt} >= now() - interval '7 days')`.mapWith(Number),
      uncategorized: sql<number>`count(*) filter (where ${B.category} is null)`.mapWith(Number),
    })
    .from(B)
    .where(eq(B.ownerId, ownerId));

  const cats = await db
    .select({ key: B.category, count: sql<number>`count(*)`.mapWith(Number) })
    .from(B)
    .where(and(eq(B.ownerId, ownerId), sql`${B.category} is not null`))
    .groupBy(B.category)
    .orderBy(desc(sql`count(*)`));

  const [{ collectionCount }] = await db
    .select({ collectionCount: sql<number>`count(*)`.mapWith(Number) })
    .from(schema.collections)
    .where(eq(schema.collections.ownerId, ownerId));

  const categorized = cats.reduce((n, c) => n + c.count, 0);

  return {
    today,
    totalSaves: counts.totalSaves,
    totalLogs: days.reduce((n, d) => n + d.count, 0),
    savesLast7Days: counts.savesLast7Days,
    logsToday: days.find((d) => d.date === today)?.count ?? 0,
    logsThisWeek: days.filter((d) => d.date >= ws && d.date <= addDays(ws, 6)).reduce((n, d) => n + d.count, 0),
    currentStreak: current,
    longestStreak: longest,
    collectionCount,
    days: days.filter((d) => d.date >= since),
    topCategories: cats.map((c) => ({
      key: c.key as FeedCategoryKey,
      count: c.count,
      share: categorized ? c.count / categorized : 0,
    })),
    uncategorized: counts.uncategorized,
  };
}
