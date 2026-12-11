import * as z from "zod/v4";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth, requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { deleteAccount } from "@/server/social/account";

const Body = z.object({ confirm: z.string().trim().min(1).max(320) });

/** Permanently delete the signed-in account and all of its data. Requires typing your username. */
export async function DELETE(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`account-delete:${user.id}`, 5, 3600);
    const { confirm } = await readJson(req, Body);
    const db = await getDb();
    const profile = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { username: true },
    });
    const expected = (profile?.username ?? user.email).toLowerCase();
    if (confirm.replace(/^@/, "").toLowerCase() !== expected) {
      throw new ApiError("invalid_request", `Type ${profile ? `your username (${profile.username})` : "your email"} to confirm.`);
    }
    // End the session (clears auth cookies), then delete — every table cascades from user.id.
    await getAuth()
      .api.signOut({ headers: await headers() })
      .catch(() => null);
    await deleteAccount(user.id);
    return Response.json({ ok: true, deleted: true });
  });
}
