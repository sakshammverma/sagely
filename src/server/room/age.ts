import "server-only";
import { ApiError } from "../http";

/**
 * Age verification boundary for The Room (18+).
 *
 * - "provider":        AGE_VERIFICATION_PROVIDER is set. A real adapter must be
 *                      registered in `PROVIDERS` below; none ship with the app,
 *                      so start() reports not_configured until one is added.
 * - "dev_attestation": development only (NODE_ENV !== "production" AND
 *                      ROOM_DEV_AGE_ATTESTATION=1). Self-attestation, clearly
 *                      labelled in the UI as NOT real verification.
 * - "unavailable":     nothing configured → Room onboarding is closed.
 */

export const MIN_AGE = 18;

export type AgeVerificationMode = "provider" | "dev_attestation" | "unavailable";

export interface AgeVerificationProvider {
  /** Machine name stored in room_profiles.verification_method. */
  name: string;
  /** Begin a verification session; the user is redirected to the provider. */
  start(userId: string, returnUrl: string): Promise<{ redirectUrl: string }>;
  /** Handle the provider's callback/webhook and report the verified result. */
  handleCallback(req: Request): Promise<{ userId: string; verified: boolean; birthDate?: string }>;
}

/** Register real adapters here (e.g. a Yoti / Persona / Veriff integration). Intentionally empty. */
const PROVIDERS: Record<string, AgeVerificationProvider> = {};

export function getAgeVerificationMode(): AgeVerificationMode {
  if (process.env.AGE_VERIFICATION_PROVIDER) return "provider";
  if (process.env.NODE_ENV !== "production" && process.env.ROOM_DEV_AGE_ATTESTATION === "1") return "dev_attestation";
  return "unavailable";
}

export function getAgeProvider(): AgeVerificationProvider {
  const name = process.env.AGE_VERIFICATION_PROVIDER ?? "";
  const p = PROVIDERS[name];
  if (!p) {
    throw new ApiError(
      "not_configured",
      `AGE_VERIFICATION_PROVIDER is set to "${name}", but no adapter for it is installed. Add one in src/server/room/age.ts.`,
    );
  }
  return p;
}

/** Whole years between a YYYY-MM-DD birth date and today (UTC). NaN for invalid input. */
export function ageFromBirthDate(birthDate: string, now = new Date()): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return NaN;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return NaN;
  if (dt > now || y < 1900) return NaN;
  let age = now.getUTCFullYear() - y;
  const beforeBirthday = now.getUTCMonth() < mo - 1 || (now.getUTCMonth() === mo - 1 && now.getUTCDate() < d);
  if (beforeBirthday) age--;
  return age;
}
