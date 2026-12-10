import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { appUrl, isLinkedInConfigured } from "@/server/config";

type TokenResponse = { access_token?: string; error?: string; error_description?: string };
type UserInfo = { name?: string; given_name?: string; family_name?: string; picture?: string; email?: string };

function back(origin: string, next: string | null, params: Record<string, string>) {
  const qs = new URLSearchParams(next ? { ...params, next } : params);
  const res = NextResponse.redirect(`${origin}/app/accounts?${qs}`, 302);
  // One-time cookies: always cleared, whatever the outcome.
  res.cookies.set("li_oauth_state", "", { path: "/api/auth/linkedin", maxAge: 0 });
  res.cookies.set("li_return", "", { path: "/api/auth/linkedin", maxAge: 0 });
  return res;
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * OAuth callback: verifies state, exchanges the code, reads the member's
 * OpenID userinfo and hands name + picture back to the client.
 *
 * The access token is intentionally NOT persisted: there is no server-side
 * user store yet, and the token grants nothing beyond basic profile data.
 * Once accounts + a database exist, store it encrypted per user (see db/schema.sql).
 */
export async function GET(req: NextRequest) {
  await connection(); // per-request only; never prerender
  const origin = appUrl(req);
  const url = new URL(req.url);
  const expected = req.cookies.get("li_oauth_state")?.value;
  const rawNext = req.cookies.get("li_return")?.value ?? null;
  const next = rawNext && /^\/app(\/[a-z0-9-]*)*$/.test(rawNext) ? rawNext : null;

  if (!isLinkedInConfigured()) return back(origin, next, { linkedin: "error", reason: "not_configured" });

  const err = url.searchParams.get("error");
  if (err) {
    return back(origin, next, { linkedin: "error", reason: err === "user_cancelled_login" || err === "user_cancelled_authorize" ? "cancelled" : err });
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !expected || !safeEqual(state, expected)) {
    return back(origin, next, { linkedin: "error", reason: "invalid_state" });
  }

  try {
    const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: `${origin}/api/auth/linkedin/callback`,
        client_id: process.env.LINKEDIN_CLIENT_ID!,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
      }),
      cache: "no-store",
    });
    const token = (await tokenRes.json().catch(() => ({}))) as TokenResponse;
    if (!tokenRes.ok || !token.access_token) {
      console.error("[linkedin] token exchange failed", tokenRes.status, token.error);
      return back(origin, next, { linkedin: "error", reason: "token_exchange_failed" });
    }

    const infoRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      cache: "no-store",
    });
    if (!infoRes.ok) {
      console.error("[linkedin] userinfo failed", infoRes.status);
      return back(origin, next, { linkedin: "error", reason: "profile_unavailable" });
    }
    const info = (await infoRes.json()) as UserInfo;
    const name = info.name || [info.given_name, info.family_name].filter(Boolean).join(" ") || "LinkedIn member";

    return back(origin, next, { linkedin: "connected", name, ...(info.picture ? { picture: info.picture } : {}) });
  } catch (e) {
    console.error("[linkedin] callback error", e);
    return back(origin, next, { linkedin: "error", reason: "network" });
  }
}
