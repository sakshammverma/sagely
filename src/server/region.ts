import "server-only";
import { headers } from "next/headers";

/**
 * Google's Gemini API terms only allow the *paid* tier when an app is offered
 * to people in the EEA, Switzerland or the UK. On a free key, requests from
 * those countries skip Gemini and use the next configured provider.
 * Set GEMINI_PAID_TIER=1 once billing is enabled on the Google Cloud project.
 */
const PAID_ONLY = new Set(
  // EEA (EU 27 + IS, LI, NO), CH, GB
  ("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB").split(" "),
);

export function geminiAllowedIn(country: string | null | undefined): boolean {
  if (process.env.GEMINI_PAID_TIER === "1") return true;
  return !country || !PAID_ONLY.has(country.toUpperCase());
}

/** Uses the country header set by Vercel or Cloudflare. Unknown country (e.g. local dev) is allowed. */
export async function geminiAllowedHere(): Promise<boolean> {
  const h = await headers();
  return geminiAllowedIn(h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry"));
}
