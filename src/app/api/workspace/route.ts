import * as z from "zod/v4";
import { and, eq } from "drizzle-orm";
import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle } from "@/server/http";
import { limit } from "@/server/rate-limit";

/**
 * The signed-in user's studio workspace (drafts, Brand DNA, tracked posts,
 * calendar) as one document with a revision number. The browser merges changes
 * from other devices (src/lib/workspace-merge.ts), then saves with the revision
 * it merged from; a stale revision gets 409 so nothing is overwritten blindly.
 */

/** Hosting platforms commonly cap request bodies at 4.5 MB. */
const MAX_BYTES = 4 * 1024 * 1024;

const Row = z.looseObject({ id: z.string().min(1).max(100) });
const Rows = (max: number) => z.array(Row).max(max);

const Body = z.object({
  baseRevision: z.number().int().min(0),
  data: z.object({
    version: z.literal(2),
    creations: Rows(5000),
    brandProfiles: Rows(100),
    activeProfileId: z.string().max(100).nullable(),
    feedback: Rows(1000),
    published: Rows(10000),
    inspirations: Rows(5000),
    planned: Rows(5000),
    usage: z.object({ month: z.string().max(7), generations: z.number().int().min(0) }),
    plan: z.enum(["free", "pro", "creator"]),
    profile: z.object({ name: z.string().max(200) }),
    preferences: z.object({ usePerformanceInsights: z.boolean() }),
  }),
});

export async function GET() {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    const db = await getDb();
    const row = await db.query.workspaces.findFirst({ where: eq(schema.workspaces.userId, user.id) });
    return Response.json({ ok: true, revision: row?.revision ?? 0, data: row?.data ?? null });
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`workspace:${user.id}`, 1200, 3600);

    const raw = await req.text();
    if (Buffer.byteLength(raw) > MAX_BYTES) {
      throw new ApiError("invalid_request", "Your workspace is too large to back up. Delete some older drafts to resume.");
    }
    let json: unknown;
    try {
      // jsonb can't store NUL characters, which some PDF imports contain.
      json = JSON.parse(raw, (_k, v) => (typeof v === "string" && v.includes("\0") ? v.replaceAll("\0", "") : v));
    } catch {
      throw new ApiError("invalid_request", "Request body must be valid JSON.");
    }
    const parsed = Body.safeParse(json);
    if (!parsed.success) throw new ApiError("invalid_request", "That workspace couldn’t be read.");
    const { baseRevision, data } = parsed.data;

    const db = await getDb();
    const w = schema.workspaces;
    const revision = baseRevision + 1;
    const saved =
      baseRevision === 0
        ? await db.insert(w).values({ userId: user.id, data, revision }).onConflictDoNothing().returning({ r: w.revision })
        : await db
            .update(w)
            .set({ data, revision })
            .where(and(eq(w.userId, user.id), eq(w.revision, baseRevision)))
            .returning({ r: w.revision });
    if (!saved.length) throw new ApiError("conflict", "This workspace changed on another device.");
    return Response.json({ ok: true, revision });
  });
}
