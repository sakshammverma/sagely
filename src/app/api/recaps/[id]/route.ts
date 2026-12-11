import { connection } from "next/server";
import { eq } from "drizzle-orm";
import * as z from "zod/v4";
import { getSessionUser, requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { buildView, loadOwnRecap, loadRecapForViewer, RECAP_THEMES } from "@/server/social/recap";
import { availableCards } from "@/server/social/recap-cards";
import { identityFor, ownerPayload, withAvatarUrl } from "@/server/social/recap-api";

/** GET — owner gets the full studio payload; others get the public view (or 404). */
export async function GET(_req: Request, ctx: RouteContext<"/api/recaps/[id]">) {
  await connection();
  return handle(async () => {
    const { id } = await ctx.params;
    const viewer = await getSessionUser();
    const found = await loadRecapForViewer(id, viewer?.id ?? null);
    if (!found) throw new ApiError("not_found", "This recap is private or doesn’t exist.");
    if (found.isOwner) return Response.json({ ok: true, owner: true, ...(await ownerPayload(found.row, found.identity)) });
    const view = await buildView(found.row, "public", found.identity);
    return Response.json({ ok: true, owner: false, recap: withAvatarUrl(view), cards: availableCards(view) });
  });
}

const Patch = z.object({
  visibility: z.enum(["private", "public"]).optional(),
  showIdentity: z.boolean().optional(),
  hiddenBookmarkIds: z.array(z.string().max(64)).max(500).optional(),
  theme: z.enum(RECAP_THEMES).optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/recaps/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const body = await readJson(req, Patch);
    const row = await loadOwnRecap(id, user.id);
    const set: Partial<typeof schema.weeklyFeedRecaps.$inferInsert> = {};
    if (body.theme) set.theme = body.theme;
    if (body.showIdentity !== undefined) set.showIdentity = body.showIdentity;
    if (body.hiddenBookmarkIds) set.hiddenBookmarkIds = [...new Set(body.hiddenBookmarkIds)];
    if (body.visibility) {
      set.visibility = body.visibility;
      set.publishedAt = body.visibility === "public" ? (row.publishedAt ?? new Date()) : null;
    }
    const db = await getDb();
    const [updated] = Object.keys(set).length
      ? await db.update(schema.weeklyFeedRecaps).set(set).where(eq(schema.weeklyFeedRecaps.id, row.id)).returning()
      : [row];
    return Response.json({ ok: true, ...(await ownerPayload(updated, await identityFor(user.id))) });
  });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/recaps/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const row = await loadOwnRecap(id, user.id);
    const db = await getDb();
    await db.delete(schema.weeklyFeedRecaps).where(eq(schema.weeklyFeedRecaps.id, row.id));
    return Response.json({ ok: true });
  });
}
