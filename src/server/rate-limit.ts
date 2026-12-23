import "server-only";
import { sql } from "drizzle-orm";
import { getDb, rowsOf } from "./db";
import { ApiError } from "./http";

/**
 * Fixed-window rate limit stored in Postgres (consistent across instances).
 *   await limit(`room-like:${userId}`, 60, 24 * 3600, "You've reached today's like limit.")
 */
export async function limit(key: string, max: number, windowSeconds: number, message?: string) {
  const db = await getDb();
  const rows = await db.execute<{ count: number }>(sql`
    insert into app_rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when app_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else app_rate_limits.count + 1 end,
      window_start = case when app_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then now() else app_rate_limits.window_start end
    returning count`);
  // Windows are at most a day long; clear out finished ones now and then.
  if (Math.random() < 0.005) {
    await db.execute(sql`delete from app_rate_limits where window_start < now() - interval '3 days'`).catch(() => null);
  }
  const count = Number(rowsOf<{ count: number }>(rows)[0]?.count ?? 0);
  if (count > max) {
    throw new ApiError("rate_limited", message ?? "You're doing that too often. Please slow down and try again shortly.");
  }
}
