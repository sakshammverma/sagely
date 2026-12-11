import * as z from "zod/v4";
import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";

const Body = z
  .object({
  targetUserId: z.string().min(1).max(64).optional(),
  /** Alternative to targetUserId for public profile pages. */
  targetUsername: z.string().trim().toLowerCase().min(1).max(32).optional(),
  targetType: z.enum(["profile", "collection", "bookmark", "recap", "room_profile", "message"]),
  targetId: z.string().max(64).nullish(),
  reason: z.enum(["spam", "harassment", "inappropriate", "impersonation", "underage", "other"]),
  details: z.string().max(1000).nullish(),
  })
  .refine((b) => Boolean(b.targetUserId || b.targetUsername));

/** File a report for the moderation queue. The reported person is never told who reported them. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`report:${user.id}`, 20, 86400, "You’ve sent a lot of reports today. Our team will review them.");
    const body = await readJson(req, Body);
    const db = await getDb();
    let targetUserId = body.targetUserId;
    if (!targetUserId) {
      const p = await db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.username, body.targetUsername!),
        columns: { userId: true },
      });
      targetUserId = p?.userId;
    }
    if (!targetUserId) throw new ApiError("not_found", "That account no longer exists.");
    if (targetUserId === user.id) throw new ApiError("invalid_request", "You can’t report yourself.");
    const exists = await db.query.user.findFirst({ where: eq(schema.user.id, targetUserId), columns: { id: true } });
    if (!exists) throw new ApiError("not_found", "That account no longer exists.");
    await db.insert(schema.userReports).values({
      reporterId: user.id,
      targetUserId,
      targetType: body.targetType,
      targetId: body.targetId ?? null,
      reason: body.reason,
      details: (body.details ?? "").trim(),
    });
    return Response.json({ ok: true });
  });
}
