import "server-only";
import { createHash } from "node:crypto";

/** Client IP as reported by the hosting proxy (first hop of x-forwarded-for). */
export function clientIp(headers: Headers): string {
  return (headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip") ?? "").trim() || "unknown";
}

/** Rate-limit key for signed-out visitors. The raw IP is never stored. */
export function anonymousKey(headers: Headers): string {
  const salt = process.env.ANALYTICS_SALT || process.env.BETTER_AUTH_SECRET || "dev-salt";
  return createHash("sha256").update(`${salt}|${clientIp(headers)}`).digest("hex").slice(0, 32);
}
