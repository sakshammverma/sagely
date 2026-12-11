#!/usr/bin/env node
/**
 * Black-box privacy regression test. Seeds private/hidden/unlisted/blocked data
 * through the real APIs, then asserts none of it leaks into public pages,
 * search, Explore, metadata or trending.
 *
 *   BASE_URL=http://localhost:3000 npm run test:privacy
 *
 * Creates throwaway @example.com accounts. Do not point at production.
 */
const B = process.env.BASE_URL ?? "http://localhost:3000";
const run = Date.now().toString(36);
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log("  ✓", msg); } else { fail++; console.log("  ✗ FAIL:", msg); } };

class Client {
  constructor(name) { this.name = name; this.cookie = ""; }
  async req(method, path, body, extraHeaders = {}) {
    const headers = { origin: B, "user-agent": "Mozilla/5.0 privacy-test", ...extraHeaders };
    if (this.cookie) headers.cookie = this.cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(B + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    const sc = res.headers.getSetCookie?.() ?? [];
    for (const c of sc) {
      const [kv] = c.split(";");
      const [k] = kv.split("=");
      const jar = Object.fromEntries(this.cookie.split("; ").filter(Boolean).map((x) => [x.split("=")[0], x]));
      jar[k] = kv;
      this.cookie = Object.values(jar).join("; ");
    }
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, text, json };
  }
  page(path) { return this.req("GET", path); }
}
const anon = new Client("anon");

async function signup(name) {
  await new Promise((r) => setTimeout(r, 4000));
  const c = new Client(name);
  let r;
  for (let i = 0; i < 12; i++) {
    r = await c.req("POST", "/api/auth/sign-up/email", { name: name[0].toUpperCase() + name.slice(1) + " Tester", email: `${name}.${run}@example.com`, password: "correct-horse-9" });
    if (r.status !== 429) break;
    await new Promise((res) => setTimeout(res, 6000));
  }
  if (r.status !== 200) throw new Error(`signup ${name}: ${r.status} ${r.text.slice(0, 200)}`);
  const me = await c.req("GET", "/api/me");
  c.username = me.json.profile.username;
  c.id = me.json.user.id;
  return c;
}
async function collection(c, name, visibility) {
  const r = await c.req("POST", "/api/collections", { name, visibility });
  if (!r.json?.ok) throw new Error(`collection ${name}: ${r.text.slice(0, 200)}`);
  return r.json.collection;
}
async function save(c, url, collectionIds, extra = {}) {
  const r = await c.req("POST", "/api/bookmarks", { url, collectionIds, ...extra });
  if (!r.json?.ok) throw new Error(`save ${url}: ${r.text.slice(0, 300)}`);
  return r.json.bookmark;
}
const body = (r) => r.text;

const YT = (id) => `https://www.youtube.com/watch?v=${id}`;

console.log("run", run);
const alice = await signup("alice" + run.slice(-4));
const bob = await signup("bob" + run.slice(-4));
const carol = await signup("carol" + run.slice(-4));
const dave = await signup("dave" + run.slice(-4));
const eve = await signup("eve" + run.slice(-4));
console.log("users:", alice.username, bob.username, carol.username, dave.username, eve.username);

const T = run.toUpperCase();
const pub = await collection(alice, `Alice Public Gems ${T}`, "public");
const priv = await collection(alice, `Alice Secret Stash ${T}`, "private");
const unl = await collection(alice, `Alice Unlisted Mix ${T}`, "unlisted");
const b1 = await save(alice, YT("dQw4w9WgXcQ"), [pub.id], { note: `PUBNOTE${T}`, category: "humor" });
const b2 = await save(alice, YT("jNQXAC9IVRw"), [priv.id], { customTitle: `SECRETTITLE${T}`, note: `SECRETNOTE${T}` });
const b3 = await save(alice, YT("9bZkp7q19f0"), [pub.id], { customTitle: `HIDDENTITLE${T}` });
const b3id = b3.bookmarkId ?? b3.id;
const hid = await alice.req("PATCH", `/api/bookmarks/${b3id}`, { hidden: true });
ok(hid.json?.ok, "hide bookmark via A's API");
await save(alice, YT("kJQP7kiw5Fk"), [unl.id], { customTitle: `UNLISTEDTITLE${T}` });

console.log("\nPublic profile (anonymous)");
let r = await anon.page(`/u/${alice.username}`);
ok(r.status === 200 && body(r).includes(`Alice Public Gems ${T}`), "public collection shown");
ok(body(r).includes(`PUBNOTE${T}`), "public note shown");
for (const s of [`Secret Stash ${T}`, `SECRETTITLE${T}`, `SECRETNOTE${T}`, `HIDDENTITLE${T}`, `UNLISTEDTITLE${T}`, `Unlisted Mix ${T}`]) ok(!body(r).includes(s), `profile hides ${s.split(" ")[0]}`);
ok(!body(r).includes(alice.id), "profile HTML has no internal user id");
ok(!body(r).includes("@example.com"), "profile HTML has no email");

console.log("\nCollection pages");
r = await anon.page(`/u/${alice.username}/${pub.slug}`);
ok(r.status === 200 && body(r).includes(`PUBNOTE${T}`) && !body(r).includes(`HIDDENTITLE${T}`), "public collection: shows public item, hides hidden item");
r = await anon.page(`/u/${alice.username}/${priv.slug}`);
ok(!body(r).includes(`SECRETTITLE${T}`) && !body(r).includes(`Secret Stash ${T}`), "private collection by slug: nothing leaks");
r = await anon.page(`/u/${alice.username}/${unl.slug}`);
ok(!body(r).includes(`UNLISTEDTITLE${T}`), "unlisted collection NOT reachable by slug");
r = await anon.page(`/c/${unl.shareToken}`);
ok(r.status === 200 && body(r).includes(`UNLISTEDTITLE${T}`) && /noindex/.test(body(r)), "unlisted via token works + noindex");
r = await anon.page(`/c/${priv.shareToken}`);
ok(!body(r).includes(`SECRETTITLE${T}`) && !body(r).includes(`Secret Stash`), "private collection token: nothing leaks");

console.log("\nExplore / search (anonymous)");
for (const q of [`Secret`, `SECRETTITLE${T}`, `HIDDENTITLE${T}`, `UNLISTEDTITLE${T}`, `Unlisted Mix ${T}`]) {
  const a = await anon.req("GET", `/api/explore?q=${encodeURIComponent(q)}`);
  const res = JSON.stringify(a.json?.results ?? {});
  const leak = res.includes(T) && (res.includes("SECRET") || res.includes("HIDDEN") || res.includes("UNLISTED") || res.includes("Secret Stash") || res.includes("Unlisted Mix") || res.includes(`kJQP7kiw5Fk`) || res.includes(`jNQXAC9IVRw`) || res.includes(`9bZkp7q19f0`));
  ok(a.json?.ok && !leak, `api search "${q.slice(0, 20)}" leaks nothing`);
}
let s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(`Public Gems ${T}`)}`);
ok(s.json?.results?.collections?.some((c) => c.name.includes(T)), "api search finds public collection");
s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(alice.username)}`);
ok(s.json?.results?.people?.some((p) => p.username === alice.username), "api search finds discoverable person");
ok(!JSON.stringify(s.json).includes(alice.id) && !JSON.stringify(s.json).includes("@example.com"), "explore API: no ids/emails");
r = await anon.page(`/explore?q=${encodeURIComponent("Secret Stash " + T)}`);
ok(r.status === 200 && !body(r).includes(`SECRETTITLE${T}`) && body(r).includes("No public results"), "explore page search hides private");
r = await anon.page(`/explore`);
ok(r.status === 200 && !body(r).includes(`SECRETTITLE${T}`) && !body(r).includes(`HIDDENTITLE${T}`) && !body(r).includes(`UNLISTEDTITLE${T}`), "explore landing hides private/hidden/unlisted");

console.log("\nPrivate profile (carol)");
const cpub = await collection(carol, `Carol Public Coll ${T}`, "public");
await save(carol, YT("dQw4w9WgXcQ"), [cpub.id], { note: `CAROLNOTE${T}` });
let pr = await carol.req("PATCH", "/api/privacy", { profilePrivate: true });
ok(pr.json?.privacy?.profilePrivate === true, "carol set private");
r = await anon.page(`/u/${carol.username}`);
ok(!body(r).includes(`Carol Public Coll ${T}`) && !body(r).includes(`CAROLNOTE${T}`), "private profile hidden from anon");
r = await bob.page(`/u/${carol.username}`);
ok(!body(r).includes(`CAROLNOTE${T}`), "private profile hidden from signed-in user");
r = await anon.page(`/u/${carol.username}/${cpub.slug}`);
ok(!body(r).includes(`CAROLNOTE${T}`), "private profile's public collection hidden");
r = await anon.page(`/c/${cpub.shareToken}`);
ok(!body(r).includes(`CAROLNOTE${T}`), "private profile's share link hidden");
s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(`Carol Public Coll ${T}`)}`);
ok(!JSON.stringify(s.json).includes(`CAROL`), "private profile absent from search");
s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(carol.username)}`);
ok(!s.json.results.people.some((p) => p.username === carol.username), "private profile absent from people search");
r = await carol.page(`/u/${carol.username}`);
ok(r.status === 200 && body(r).includes("Only you can see this") && body(r).includes(`Carol Public Coll ${T}`), "owner sees own private profile with banner");
let f = await bob.req("POST", "/api/follow", { username: carol.username });
ok(f.status === 404, "can't follow private profile");
r = await anon.page(`/u/${carol.username}`);
const metaTitle = (body(r).match(/<title>([^<]*)<\/title>/) || [])[1];
ok(!metaTitle || !metaTitle.includes("Carol"), `metadata reveals nothing (title: ${metaTitle})`);

console.log("\nNon-discoverable (dave)");
const dpub = await collection(dave, `Dave Public Coll ${T}`, "public");
await save(dave, YT("jNQXAC9IVRw"), [dpub.id], { note: `DAVENOTE${T}` });
await dave.req("PATCH", "/api/privacy", { discoverable: false });
r = await anon.page(`/u/${dave.username}`);
ok(r.status === 200 && body(r).includes(`Dave Public Coll ${T}`), "non-discoverable profile still reachable by link");
s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(`Dave Public Coll ${T}`)}`);
ok(!JSON.stringify(s.json.results).includes(`Dave Public Coll ${T}`), "non-discoverable collection absent from search");
s = await anon.req("GET", `/api/explore?q=${encodeURIComponent(`DAVENOTE${T}`)}`);
s = await anon.req("GET", `/api/explore`);
ok(!JSON.stringify(s.json).includes(`DAVENOTE${T}`) && !JSON.stringify(s.json).includes(`Dave Public Coll ${T}`), "non-discoverable absent from explore sections");

console.log("\nBlocking (alice blocks eve)");
let bl = await alice.req("POST", "/api/safety/block", { username: eve.username });
ok(bl.json?.ok, "block by username");
bl = await alice.req("POST", "/api/safety/block", { userId: eve.id });
ok(bl.json?.ok, "block idempotent by userId");
r = await eve.page(`/u/${alice.username}`);
ok(!body(r).includes(`PUBNOTE${T}`) && !body(r).includes(`Alice Public Gems ${T}`), "blocked user can't see blocker's profile");
r = await eve.page(`/u/${alice.username}/${pub.slug}`);
ok(!body(r).includes(`PUBNOTE${T}`), "blocked user can't see blocker's collection");
s = await eve.req("GET", `/api/explore?q=${encodeURIComponent(`Public Gems ${T}`)}`);
ok(!JSON.stringify(s.json.results).includes(`Public Gems ${T}`), "blocked user can't find blocker in search");
s = await eve.req("GET", `/api/explore?q=${encodeURIComponent(alice.username)}`);
ok(!s.json.results.people.some((p) => p.username === alice.username), "blocked user can't find blocker in people search");
r = await alice.page(`/u/${eve.username}`);
ok(body(r).includes("This page isn’t available") && !body(r).includes("Follow"), "blocker can't see blocked user's profile");
if (!body(r).includes("This page isn’t available")) console.log(body(r).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 1500));
f = await eve.req("POST", "/api/follow", { username: alice.username });
ok(f.status === 404, "blocked user can't follow");
const blocks = await alice.req("GET", "/api/safety/blocks");
ok(blocks.json?.blocks?.length === 1 && !JSON.stringify(blocks.json).includes("@example.com"), "blocks list (no emails)");
ok((await anon.req("GET", "/api/safety/blocks")).status === 401, "blocks list requires auth");

console.log("\nFollow + notifications");
f = await bob.req("POST", "/api/follow", { username: alice.username });
ok(f.json?.following === true && f.json.followers === 1, "bob follows alice");
f = await bob.req("POST", "/api/follow", { username: alice.username });
ok(f.json?.followers === 1, "follow idempotent");
f = await bob.req("POST", "/api/follow", { username: bob.username });
ok(f.status === 400, "can't follow self");
const meA = await alice.req("GET", "/api/me");
ok(meA.json?.unread?.notifications >= 1, "alice got a follow notification");
ok((await anon.req("POST", "/api/follow", { username: alice.username })).status === 401, "anon can't follow");

console.log("\nReports");
let rep = await bob.req("POST", "/api/safety/report", { targetUsername: alice.username, targetType: "collection", targetId: pub.id, reason: "spam" });
ok(rep.json?.ok, "report by username");
rep = await bob.req("POST", "/api/safety/report", { targetUserId: alice.id, targetType: "profile", reason: "other", details: "test" });
ok(rep.json?.ok, "report by userId");
rep = await bob.req("POST", "/api/safety/report", { targetUserId: bob.id, targetType: "profile", reason: "other" });
ok(rep.status === 400, "can't report self");

console.log("\nView tracking");
let v = await anon.req("POST", "/api/interactions", { kind: "collection_view", username: alice.username, collectionId: pub.id });
ok(v.json?.recorded === true, "anon view recorded");
v = await anon.req("POST", "/api/interactions", { kind: "collection_view", username: alice.username, collectionId: priv.id });
ok(v.json?.recorded === false, "private collection view not recorded");
v = await anon.req("POST", "/api/interactions", { kind: "collection_view", username: alice.username, collectionId: unl.id });
ok(v.json?.recorded === false, "unlisted collection view not recorded");
v = await alice.req("POST", "/api/interactions", { kind: "profile_view", username: alice.username });
ok(v.json?.recorded === false, "owner's own view not recorded");
v = await anon.req("POST", "/api/interactions", { kind: "profile_view", username: carol.username });
ok(v.json?.recorded === false, "private profile view not recorded");
v = await anon.req("POST", "/api/interactions", { kind: "profile_view", username: alice.username }, );
v = await new Client("bot").req("POST", "/api/interactions", { kind: "profile_view", username: alice.username }, { "user-agent": "curl/8" });
ok(v.json?.recorded === false, "bot UA not counted");
// second distinct viewer to make it trending
await bob.req("POST", "/api/interactions", { kind: "collection_view", username: alice.username, collectionId: pub.id });
s = await anon.req("GET", `/api/explore`);
const tc = s.json.trending.collections.find((c) => c.id === pub.id);
ok(tc && tc.views7d === 2, `trending collection with real count (views7d=${tc?.views7d})`);

console.log("\nProfile editing");
let pe = await alice.req("PATCH", "/api/profile", { featuredCollectionId: priv.id });
ok(pe.status === 400, "can't feature private collection");
pe = await alice.req("PATCH", "/api/profile", { featuredBookmarkIds: [b2.bookmarkId ?? b2.id] });
ok(pe.status === 400, "can't feature private save");
pe = await alice.req("PATCH", "/api/profile", { featuredBookmarkIds: [b3id] });
ok(pe.status === 400, "can't feature hidden save");
pe = await alice.req("PATCH", "/api/profile", { featuredCollectionId: pub.id, featuredBookmarkIds: [b1.bookmarkId ?? b1.id], bio: `BIO${T}`, interests: ["design", "tech"], theme: "sage" });
ok(pe.json?.ok, "valid profile update");
let uc = await alice.req("GET", `/api/profile/username-check?u=admin`);
ok(uc.json?.available === false, "reserved username rejected");
uc = await alice.req("GET", `/api/profile/username-check?u=${bob.username}`);
ok(uc.json?.available === false, "taken username rejected");
pe = await alice.req("PATCH", "/api/profile", { username: bob.username });
ok(pe.status === 409, "username conflict 409");
ok((await anon.req("GET", "/api/profile")).status === 401, "profile API requires auth");
r = await anon.page(`/u/${alice.username}`);
ok(body(r).includes(`BIO${T}`) && body(r).includes("Featured"), "profile shows bio + featured");
// collection made private → disappears from featured/public immediately
await alice.req("PATCH", `/api/collections/${pub.id}`, { visibility: "private" });
r = await anon.page(`/u/${alice.username}`);
ok(!body(r).includes(`PUBNOTE${T}`) && !body(r).includes(`Alice Public Gems ${T}`), "making collection private removes it (and its featured items) everywhere");
s = await anon.req("GET", `/api/explore`);
ok(!JSON.stringify(s.json).includes(`Public Gems ${T}`), "...including trending");

console.log("\nAccount deletion");
const zed = await signup("zed" + run.slice(-4));
const zc = await collection(zed, `Zed Coll ${T}`, "public");
await save(zed, YT("dQw4w9WgXcQ"), [zc.id]);
let del = await zed.req("DELETE", "/api/account", { confirm: "wrong" });
ok(del.status === 400, "wrong confirmation rejected");
del = await zed.req("DELETE", "/api/account", { confirm: zed.username });
ok(del.json?.deleted === true, "account deleted");
r = await anon.page(`/u/${zed.username}`);
ok(!body(r).includes(`Zed Coll ${T}`), "deleted profile gone");
ok((await zed.req("GET", "/api/me")).json?.user === null, "deleted user's session is gone");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
