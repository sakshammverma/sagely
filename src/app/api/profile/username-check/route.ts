import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { handle } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { USERNAME_RE, isUsernameAllowed } from "@/server/social/profile-bootstrap";

/** Live availability check for the profile editor. Signed-in only (no public enumeration). */
export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    await limit(`username-check:${user.id}`, 120, 600);
    const u = (new URL(req.url).searchParams.get("u") ?? "").trim().toLowerCase();
    if (!USERNAME_RE.test(u)) {
      return Response.json({ ok: true, available: false, reason: "3–24 characters: lowercase letters, numbers and underscores." });
    }
    if (!isUsernameAllowed(u)) return Response.json({ ok: true, available: false, reason: "That name is reserved." });
    const db = await getDb();
    const row = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.username, u), columns: { userId: true } });
    if (row && row.userId !== user.id) return Response.json({ ok: true, available: false, reason: "That username is taken." });
    return Response.json({ ok: true, available: true, reason: row ? "This is your current username." : "Available" });
  });
}
