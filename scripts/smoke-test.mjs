#!/usr/bin/env node
/**
 * Read-only check of a deployed site. Creates no accounts and uses no AI quota,
 * so it's safe to run against production after every deploy.
 *
 *   BASE_URL=https://your-domain npm run test:smoke
 */
const base = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
let failed = 0;
const ok = (cond, msg, detail = "") => {
  if (!cond) failed++;
  console.log(`  ${cond ? "✓" : "✗ FAIL:"} ${msg}${!cond && detail ? ` (${detail})` : ""}`);
};
const get = (path) => fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000) });

console.log(`Checking ${base}\n`);
const health = await get("/api/health");
ok(health.status === 200, "database reachable and migrated", `status ${health.status}`);

for (const path of ["/", "/explore", "/sign-up", "/sign-in", "/forgot-password", "/privacy", "/terms", "/app", "/app/create"]) {
  const res = await get(path);
  ok(res.status === 200, `${path} loads`, `status ${res.status}`);
}
ok((await get("/this-page-does-not-exist")).status === 404, "unknown pages return 404");

const home = await get("/");
const html = await home.text();
ok(home.headers.get("x-frame-options") === "DENY", "security headers are set");
const og = html.match(/property="og:image" content="([^"]+)"/)?.[1] ?? "";
ok(og.startsWith(base), "link previews use this address (APP_URL at build time)", og || "no og:image");
const image = await get("/opengraph-image");
ok(image.headers.get("content-type") === "image/png" && image.status === 200, "link preview image renders", `status ${image.status}`);
ok((await (await get("/robots.txt")).text()).includes(`${base}/sitemap.xml`), "robots.txt points at the sitemap");

for (const path of ["/api/workspace", "/api/profile", "/api/safety/blocks"]) {
  const res = await get(path);
  ok(res.status === 401, `${path} needs sign-in`, `status ${res.status}`);
}
ok((await get("/api/admin/reports")).status === 404, "moderation is hidden from visitors");

const caps = await (await get("/api/capabilities")).json();
console.log("\nFeatures");
const feature = (on, label, fix) => console.log(`  ${on ? "on " : "OFF"}  ${label}${on ? "" : `: ${fix}`}`);
feature(caps.ai, "AI generation", "set GEMINI_API_KEY and/or GROQ_API_KEY");
feature(caps.transcripts, "YouTube transcripts", "set GEMINI_API_KEY");
feature(caps.audioTranscription, "File transcription", "set GROQ_API_KEY");
feature(caps.email, "Password reset email", "set RESEND_API_KEY and EMAIL_FROM");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);
