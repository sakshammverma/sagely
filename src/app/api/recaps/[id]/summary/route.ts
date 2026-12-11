import { requireUser } from "@/server/auth";
import { isAIConfigured } from "@/server/config";
import { ApiError, handle } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { loadOwnRecap } from "@/server/social/recap";
import { identityFor, ownerPayload } from "@/server/social/recap-api";
import { generateRecapSummary } from "@/server/social/recap-summary";

/** POST — write the optional AI summary (honest 503 when AI isn't configured). */
export async function POST(_req: Request, ctx: RouteContext<"/api/recaps/[id]/summary">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const row = await loadOwnRecap(id, user.id);
    if (!isAIConfigured()) {
      throw new ApiError("not_configured", "AI summaries aren’t set up on this deployment. Your recap works fine without one.");
    }
    await limit(`recap-summary:${user.id}`, 12, 24 * 3600, "You’ve reached today’s limit for AI recap summaries.");
    const updated = await generateRecapSummary(row);
    return Response.json({ ok: true, ...(await ownerPayload(updated, await identityFor(user.id))) });
  });
}
