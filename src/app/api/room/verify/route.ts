import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { getDb, schema } from "@/server/db";
import { ApiError, handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { ageFromBirthDate, getAgeVerificationMode, MIN_AGE } from "@/server/room/age";

const Body = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Explicit consent to The Room's terms (opt-in). */
  consent: z.literal(true),
  /** Development self-attestation checkbox. */
  attest: z.literal(true),
});

/**
 * DEVELOPMENT-ONLY self-attestation. Refused unless the mode is
 * "dev_attestation" (NODE_ENV !== production AND ROOM_DEV_AGE_ATTESTATION=1).
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    if (getAgeVerificationMode() !== "dev_attestation") {
      throw new ApiError("not_configured", "Self-attestation is disabled. Age verification requires a configured provider.");
    }
    await limit(`room-verify:${user.id}`, 5, 24 * 3600, "Too many verification attempts today.");
    const body = await readJson(req, Body);
    const age = ageFromBirthDate(body.birthDate);
    if (Number.isNaN(age)) throw new ApiError("invalid_request", "Enter a valid date of birth.");

    const db = await getDb();
    const rp = schema.roomProfiles;
    const existing = await db.query.roomProfiles.findFirst({ where: eq(rp.userId, user.id) });
    if (existing?.ageVerification === "failed") {
      throw new ApiError("forbidden", "Age verification didn’t pass for this account. The Room is for adults (18+) only.");
    }
    if (existing?.ageVerification === "verified") return Response.json({ ok: true, status: "verified" });

    const prof = await db.query.userProfiles.findFirst({ where: eq(schema.userProfiles.userId, user.id) });
    const passed = age >= MIN_AGE;
    const values = {
      displayName: (prof?.displayName ?? user.name).slice(0, 40) || "Member",
      birthDate: body.birthDate,
      ageVerification: passed ? "verified" : "failed",
      verificationMethod: "dev_attestation",
      verifiedAt: passed ? new Date() : null,
    };
    if (existing) await db.update(rp).set(values).where(eq(rp.userId, user.id));
    else await db.insert(rp).values({ userId: user.id, ...values });

    if (!passed) throw new ApiError("forbidden", "The Room is for adults (18+) only.");
    return Response.json({ ok: true, status: "verified" });
  });
}
