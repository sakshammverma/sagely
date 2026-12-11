import * as z from "zod/v4";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { recordView, viewerKeyFor } from "@/server/social/trending";

const Body = z.object({
  kind: z.enum(["profile_view", "collection_view", "recap_view"]),
  username: z.string().trim().toLowerCase().min(1).max(32),
  collectionId: z.string().max(64).nullish(),
  recapId: z.string().max(64).nullish(),
});

/**
 * View beacon for trending. Always answers { ok: true } (no existence oracle);
 * only real, de-duplicated views of currently public content are stored.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, Body);
    const viewer = await getSessionUser().catch(() => null);
    const key = viewerKeyFor(viewer?.id ?? null, req.headers);
    if (!key) return Response.json({ ok: true, recorded: false });
    await limit(`itx:${key}`, 300, 3600);
    const db = await getDb();
    const target = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.username, body.username),
      columns: { userId: true },
    });
    if (!target) return Response.json({ ok: true, recorded: false });
    const recorded = await recordView({
      kind: body.kind,
      targetUserId: target.userId,
      collectionId: body.collectionId ?? null,
      recapId: body.recapId ?? null,
      viewerId: viewer?.id ?? null,
      headers: req.headers,
    });
    return Response.json({ ok: true, recorded });
  });
}
