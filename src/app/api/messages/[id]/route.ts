import { connection } from "next/server";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { conversationView, listMessages, sendMessage } from "@/server/room/chat";

/** GET ?after=<ISO> → new messages (polling). Without `after`, also returns the conversation header. */
export async function GET(req: Request, ctx: RouteContext<"/api/messages/[id]">) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const afterRaw = new URL(req.url).searchParams.get("after");
    const after = afterRaw ? new Date(afterRaw) : null;
    const validAfter = after && !Number.isNaN(after.getTime()) ? after : null;
    const conversation = validAfter ? null : await conversationView(user.id, id);
    const { open, messages } = await listMessages(user.id, id, validAfter);
    return Response.json({ ok: true, open, conversation, messages });
  });
}

const Send = z.object({
  body: z.string().max(2000),
  attachment: z.object({ type: z.enum(["collection", "reel"]), id: z.string().min(1).max(64) }).nullable().optional(),
});

export async function POST(req: Request, ctx: RouteContext<"/api/messages/[id]">) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;
    await limit(`msg-min:${user.id}`, 30, 60, "You’re sending messages too quickly. Wait a moment.");
    await limit(`msg-day:${user.id}`, 500, 24 * 3600, "You’ve reached today’s message limit.");
    const body = await readJson(req, Send);
    const message = await sendMessage(user.id, id, body.body, body.attachment ?? null);
    return Response.json({ ok: true, message });
  });
}
