import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { act, requireMember, undoPass, withdrawLike } from "@/server/room/room";

const Act = z.object({
  userId: z.string().min(1).max(64),
  kind: z.enum(["like", "pass"]),
  note: z.string().trim().max(280).optional(),
});

/** Like (optionally with a note = connection request) or pass. Matches need both likes. */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const me = await requireMember(user.id, { needActive: true });
    const body = await readJson(req, Act);
    const note = body.kind === "like" && body.note ? body.note : null;
    if (body.kind === "like") {
      await limit(`room-like:${user.id}`, 150, 24 * 3600, "You’ve reached today’s like limit. Come back tomorrow.");
      if (note) await limit(`room-note:${user.id}`, 30, 24 * 3600, "You’ve sent today’s maximum of notes. You can still like without one.");
    } else {
      await limit(`room-pass:${user.id}`, 500, 24 * 3600);
    }
    const res = await act(me, body.userId, body.kind, note);
    return Response.json({ ok: true, matched: res.matched, conversationId: res.conversationId });
  });
}

const Undo = z.object({ userId: z.string().min(1).max(64), what: z.enum(["pass", "like"]) });

/** Undo a pass, or withdraw a pending like. */
export async function DELETE(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await requireMember(user.id);
    const body = await readJson(req, Undo);
    if (body.what === "pass") await undoPass(user.id, body.userId);
    else await withdrawLike(user.id, body.userId);
    return Response.json({ ok: true });
  });
}
