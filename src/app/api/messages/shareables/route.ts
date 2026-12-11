import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { handle } from "@/server/http";
import { shareables } from "@/server/room/chat";

/** The caller's own public collections + public saves, for chat attachments. */
export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ ok: true, ...(await shareables(user.id)) });
  });
}
