import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { createSuggested } from "@/server/social/collections";

const Body = z.object({ names: z.array(z.string().max(60)).min(1).max(12) });

/** Create starter collections the user explicitly picked (all private). */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { names } = await readJson(req, Body);
    await limit(`collection-create:${user.id}`, 60, 3600);
    const collections = await createSuggested(user.id, names);
    return Response.json({ ok: true, collections }, { status: 201 });
  });
}
