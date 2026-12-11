import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import * as z from "zod/v4";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { activeWeeks, addDays, clampOffset, isMonday, localToday, mondayOf, upsertRecap, type RecapData } from "@/server/social/recap";
import { identityFor, ownerPayload } from "@/server/social/recap-api";

/** GET /api/recaps?tz=<getTimezoneOffset()> — my recaps + weeks with activity. */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const tz = clampOffset(new URL(req.url).searchParams.get("tz"));
    const db = await getDb();
    const [rows, weeks] = await Promise.all([
      db
        .select()
        .from(schema.weeklyFeedRecaps)
        .where(eq(schema.weeklyFeedRecaps.ownerId, user.id))
        .orderBy(desc(schema.weeklyFeedRecaps.weekStart))
        .limit(52),
      activeWeeks(user.id, tz),
    ]);
    return Response.json({
      ok: true,
      currentWeek: weeks.currentWeek,
      activeWeeks: weeks.weeks,
      recaps: rows.map((r) => ({
        id: r.id,
        weekStart: r.weekStart,
        visibility: r.visibility,
        totals: (r.data as RecapData).totals,
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  });
}

const CreateBody = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tzOffsetMinutes: z.number().int().min(-840).max(840).optional(),
});

/** POST /api/recaps — generate (or refresh) the snapshot for a week. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await readJson(req, CreateBody);
    const tz = clampOffset(body.tzOffsetMinutes ?? 0);
    if (!isMonday(body.weekStart)) throw new ApiError("invalid_request", "weekStart must be a Monday (YYYY-MM-DD).");
    const thisWeek = mondayOf(localToday(tz));
    if (body.weekStart > thisWeek) throw new ApiError("invalid_request", "That week hasn’t started yet.");
    if (body.weekStart < addDays(thisWeek, -7 * 104)) throw new ApiError("invalid_request", "Recaps are available for the last two years.");
    await limit(`recap-generate:${user.id}`, 40, 3600, "You’ve refreshed recaps a lot this hour. Try again later.");

    const { recap, refreshed } = await upsertRecap(user.id, body.weekStart, tz);
    if (!recap) {
      return Response.json({
        ok: true,
        empty: true,
        message: "Nothing saved or logged that week yet — there’s nothing to recap.",
      });
    }
    return Response.json({ ok: true, empty: false, refreshed, ...(await ownerPayload(recap, await identityFor(user.id))) });
  });
}
