import { connection } from "next/server";
import { getSessionUser } from "@/server/auth";
import { handle } from "@/server/http";
import { listReports, requireAdmin } from "@/server/room/moderation";

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await getSessionUser();
    requireAdmin(user);
    const status = new URL(req.url).searchParams.get("status") === "closed" ? "closed" : "open";
    return Response.json({ ok: true, reports: await listReports(status) });
  });
}
