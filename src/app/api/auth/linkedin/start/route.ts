import { randomBytes } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { appUrl, isLinkedInConfigured } from "@/server/config";

/**
 * Starts "Sign In with LinkedIn using OpenID Connect".
 * Scopes: openid profile email — the only member data LinkedIn grants to
 * standard apps. Reading posts/analytics requires partner-only APIs.
 */
export async function GET(req: NextRequest) {
  await connection(); // per-request only; never prerender
  const origin = appUrl(req);
  if (!isLinkedInConfigured()) {
    return NextResponse.redirect(`${origin}/app/accounts?linkedin=error&reason=not_configured`, 302);
  }

  const state = randomBytes(24).toString("base64url");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.LINKEDIN_CLIENT_ID!,
    redirect_uri: `${origin}/api/auth/linkedin/callback`,
    scope: "openid profile email",
    state,
  });
  const res = NextResponse.redirect(`https://www.linkedin.com/oauth/v2/authorization?${params}`, 302);
  res.cookies.set("li_oauth_state", state, {
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/api/auth/linkedin",
    maxAge: 600,
  });
  // Optional in-app return path (e.g. /app/brand-dna). Only same-app paths are allowed.
  const ret = req.nextUrl.searchParams.get("return");
  if (ret && /^\/app(\/[a-z0-9-]*)*$/.test(ret)) {
    res.cookies.set("li_return", ret, { httpOnly: true, sameSite: "lax", path: "/api/auth/linkedin", maxAge: 600 });
  }
  return res;
}
