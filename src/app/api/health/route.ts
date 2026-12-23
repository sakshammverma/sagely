import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";

/** Uptime check: 200 when the app can reach a migrated database, 503 otherwise. */
export async function GET() {
  await connection();
  try {
    const db = await getDb();
    await db.execute(sql`select 1 from workspaces limit 1`);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[health] database check failed", err);
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
