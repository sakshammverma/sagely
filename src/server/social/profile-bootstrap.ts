import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";

const RESERVED = new Set([
  "admin", "api", "app", "explore", "settings", "help", "support", "about", "login", "signin", "sign-in",
  "signup", "sign-up", "u", "me", "room", "messages", "notifications", "sagely", "feed", "collections",
  "recap", "terms", "privacy", "moderator", "staff", "official", "null", "undefined",
]);

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

export function isUsernameAllowed(u: string) {
  return USERNAME_RE.test(u) && !RESERVED.has(u);
}

function slugBase(name: string, email: string) {
  const raw = (email.split("@")[0] || name || "user")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 18);
  return raw.length >= 3 ? raw : `${raw}user`.slice(0, 18);
}

/** Creates the profile + privacy rows for a new account (idempotent). */
export async function ensureProfile(u: { id: string; name: string; email: string }) {
  const db = await getDb();
  const existing = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, u.id) });
  if (!existing) {
    const base = slugBase(u.name, u.email);
    let username = isUsernameAllowed(base) ? base : `${base}_1`;
    for (let i = 0; i < 20; i++) {
      const taken = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.username, username) });
      if (!taken && isUsernameAllowed(username)) break;
      username = `${base.slice(0, 18)}${Math.floor(100 + Math.random() * 9000)}`;
    }
    await db
      .insert(schema.userProfiles)
      .values({ userId: u.id, username, displayName: u.name?.trim() || username })
      .onConflictDoNothing();
  }
  await db.insert(schema.userPrivacySettings).values({ userId: u.id }).onConflictDoNothing();
  await db.insert(schema.discoveryPreferences).values({ userId: u.id }).onConflictDoNothing();
}
