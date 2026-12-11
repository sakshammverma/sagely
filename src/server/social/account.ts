import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";

/**
 * Permanently delete an account. Every user-owned table references user.id
 * with ON DELETE CASCADE, so this removes: sessions, profile, privacy settings,
 * media (avatars/covers/Room photos), bookmarks, collections, feed logs, recaps,
 * follows, interactions, notifications, Room profile/likes/matches/messages,
 * blocks and the user's reports. Reel metadata rows (shared, non-personal) remain.
 */
export async function deleteAccount(userId: string) {
  const db = await getDb();
  await db.delete(schema.user).where(eq(schema.user.id, userId));
}
