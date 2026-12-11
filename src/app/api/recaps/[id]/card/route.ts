import { connection } from "next/server";
import { getSessionUser } from "@/server/auth";
import { buildView, loadRecapForViewer } from "@/server/social/recap";
import { availableCards, CARD_NAMES, renderCard, type CardFormat, type CardName } from "@/server/social/recap-cards";

/**
 * GET /api/recaps/:id/card?card=overview&format=story|feed[&view=public]
 * Owner → owner view (or the public preview with view=public); everyone else → public view only.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/recaps/[id]/card">) {
  await connection();
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const card = (CARD_NAMES as readonly string[]).includes(q.get("card") ?? "") ? (q.get("card") as CardName) : "overview";
  const format: CardFormat = q.get("format") === "story" ? "story" : "feed";
  const viewer = await getSessionUser().catch(() => null);
  const found = await loadRecapForViewer(id, viewer?.id ?? null);
  if (!found) return new Response("Not found", { status: 404 });
  const mode = found.isOwner && q.get("view") !== "public" ? "owner" : "public";
  const view = await buildView(found.row, mode, found.identity);
  if (!availableCards(view).includes(card)) return new Response("This card has no content", { status: 404 });
  try {
    return await renderCard(view, card, format, {
      // Content depends on the viewer → never store in shared caches.
      "cache-control": "private, no-store",
      "content-disposition": `inline; filename="week-in-reels-${view.weekStart}-${card}-${format}.png"`,
    });
  } catch (err) {
    console.error("[recap-card] render failed", err);
    return new Response("Couldn’t render this card", { status: 500 });
  }
}
