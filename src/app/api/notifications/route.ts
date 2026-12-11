import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { listNotifications } from "@/server/room/notifications";

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ ok: true, notifications: await listNotifications(user.id) });
  });
}
