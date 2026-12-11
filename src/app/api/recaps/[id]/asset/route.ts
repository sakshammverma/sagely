import * as z from "zod/v4";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { loadOwnRecap } from "@/server/social/recap";
import { CARD_NAMES } from "@/server/social/recap-cards";

const Body = z.object({
  card: z.enum([...CARD_NAMES, "all"]),
  format: z.enum(["story", "feed"]),
  action: z.enum(["download", "share", "copy_link"]),
});

/** POST — log a download/share/copy of a recap card (owner only). */
export async function POST(req: Request, ctx: RouteContext<"/api/recaps/[id]/asset">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req, Body);
    const row = await loadOwnRecap(id, user.id);
    await limit(`recap-asset:${user.id}`, 200, 3600);
    const db = await getDb();
    await db.insert(schema.recapAssets).values({ recapId: row.id, card: body.card, format: body.format, action: body.action });
    return Response.json({ ok: true });
  });
}
