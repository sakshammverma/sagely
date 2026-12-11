import { connection } from "next/server";
import { getSessionUser } from "@/server/auth";
import { readMedia } from "@/server/media";

/** Serve an uploaded image, enforcing the access rules in server/media.ts. */
export async function GET(_req: Request, ctx: RouteContext<"/api/media/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const viewer = await getSessionUser().catch(() => null);
  const row = await readMedia(id, viewer?.id ?? null);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      "content-type": row.mime,
      // Private: access depends on the viewer, so never cache in shared caches.
      "cache-control": "private, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
