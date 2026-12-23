import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "../db";
import { ApiError } from "../http";
import { notify } from "../social/safety";
import type { AdminReport } from "@/components/room/types";

/**
 * Admins are configured with ADMIN_EMAILS (comma-separated, case-insensitive).
 * The address must be verified: otherwise anyone could sign up with an admin's
 * email first and get the moderation queue.
 */
export function isAdmin(user: { email: string; emailVerified: boolean } | null) {
  if (!user) return false;
  if (!user.emailVerified && process.env.NODE_ENV === "production") return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(user.email.trim().toLowerCase());
}

export function requireAdmin(user: { email: string; emailVerified: boolean } | null) {
  // 404 (not 403) so the moderation surface isn't discoverable.
  if (!isAdmin(user)) throw new ApiError("not_found", "Not found.");
}

const R = schema.userReports;

export async function listReports(status: "open" | "closed"): Promise<AdminReport[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(R)
    .where(status === "open" ? eq(R.status, "open") : inArray(R.status, ["dismissed", "actioned"]))
    .orderBy(desc(R.createdAt))
    .limit(200);
  const userIds = [...new Set(rows.flatMap((r) => [r.reporterId, r.targetUserId]).filter((x): x is string => Boolean(x)))];
  const users = userIds.length
    ? await db
        .select({
          id: schema.user.id,
          email: schema.user.email,
          username: schema.userProfiles.username,
          displayName: schema.userProfiles.displayName,
          suspendedAt: schema.userProfiles.suspendedAt,
        })
        .from(schema.user)
        .leftJoin(schema.userProfiles, eq(schema.userProfiles.userId, schema.user.id))
        .where(inArray(schema.user.id, userIds))
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));

  const out: AdminReport[] = [];
  for (const r of rows) {
    const rep = r.reporterId ? byId.get(r.reporterId) : undefined;
    const tgt = r.targetUserId ? byId.get(r.targetUserId) : undefined;
    out.push({
      id: r.id,
      status: r.status as AdminReport["status"],
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      details: r.details,
      createdAt: r.createdAt.toISOString(),
      reporter: { id: r.reporterId, username: rep?.username ?? null, email: rep?.email ?? "(deleted)" },
      target: {
        id: r.targetUserId,
        username: tgt?.username ?? null,
        displayName: tgt?.displayName ?? null,
        email: tgt?.email ?? "(deleted)",
        suspended: Boolean(tgt?.suspendedAt),
      },
      context: r.targetUserId ? await contextFor(r.targetType, r.targetId, r.targetUserId) : "Account deleted.",
    });
  }
  return out;
}

/** Minimal context a moderator needs to judge the report. */
async function contextFor(type: string, id: string | null, targetUserId: string): Promise<string | null> {
  const db = await getDb();
  if (type === "message" && id) {
    const m = await db.query.conversationMessages.findFirst({ where: eq(schema.conversationMessages.id, id) });
    if (m && m.senderId === targetUserId) return `Message: “${m.body.slice(0, 500)}”${m.attachment ? " (+ attachment)" : ""}`;
    return "Message no longer available.";
  }
  if (type === "room_profile") {
    const p = await db.query.roomProfiles.findFirst({ where: eq(schema.roomProfiles.userId, targetUserId) });
    return p ? `Room profile: ${p.displayName} — “${p.intro.slice(0, 300)}”${p.city ? ` · ${p.city}` : ""}` : "Room profile deleted.";
  }
  if (type === "collection" && id) {
    const c = await db.query.collections.findFirst({ where: eq(schema.collections.id, id) });
    return c ? `Collection: ${c.name} (${c.visibility}) — “${c.description.slice(0, 300)}”` : "Collection deleted.";
  }
  if (type === "profile") {
    const p = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, targetUserId) });
    return p ? `Profile: @${p.username} — “${p.bio.slice(0, 300)}”` : null;
  }
  return null;
}

export async function resolveReport(reportId: string, action: "dismiss" | "suspend", adminId: string) {
  const db = await getDb();
  const r = await db.query.userReports.findFirst({ where: eq(R.id, reportId) });
  if (!r) throw new ApiError("not_found", "Report not found.");
  if (action === "suspend") {
    if (!r.targetUserId) throw new ApiError("conflict", "That account has been deleted.");
    await setSuspended(r.targetUserId, true);
  }
  await db
    .update(R)
    .set({ status: action === "suspend" ? "actioned" : "dismissed", reviewedAt: new Date(), reviewedBy: adminId })
    .where(eq(R.id, reportId));
  // The reporter learns it was reviewed — never the outcome.
  if (r.status === "open" && r.reporterId) await notify(r.reporterId, "report_update", { entityId: r.id });
}

export async function setSuspended(userId: string, suspended: boolean) {
  const db = await getDb();
  await db
    .update(schema.userProfiles)
    .set({ suspendedAt: suspended ? new Date() : null })
    .where(eq(schema.userProfiles.userId, userId));
  if (suspended) {
    await db.update(schema.roomProfiles).set({ active: false }).where(eq(schema.roomProfiles.userId, userId));
  }
}

