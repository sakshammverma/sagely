import * as z from "zod/v4";
import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";

const Body = z.object({
  profilePrivate: z.boolean().optional(),
  discoverable: z.boolean().optional(),
  recapsPublic: z.boolean().optional(),
});

/** Update privacy settings. Takes effect immediately on every public surface (they're enforced in SQL). */
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`privacy:${user.id}`, 60, 3600);
    const body = await readJson(req, Body);
    const db = await getDb();
    await db
      .insert(schema.userPrivacySettings)
      .values({ userId: user.id, ...body })
      .onConflictDoUpdate({ target: schema.userPrivacySettings.userId, set: body });
    const row = await db.query.userPrivacySettings.findFirst({ where: eq(schema.userPrivacySettings.userId, user.id) });
    return Response.json({
      ok: true,
      privacy: { profilePrivate: row!.profilePrivate, discoverable: row!.discoverable, recapsPublic: row!.recapsPublic },
    });
  });
}
