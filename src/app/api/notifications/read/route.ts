import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { markRead } from "@/server/room/notifications";

const Body = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ ids: z.array(z.string().max(64)).min(1).max(200) }),
  z.object({ kinds: z.array(z.enum(["follow", "room_like", "room_match", "room_message", "report_update"])).min(1) }),
]);

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await readJson(req, Body);
    await markRead(user.id, body);
    return Response.json({ ok: true });
  });
}
