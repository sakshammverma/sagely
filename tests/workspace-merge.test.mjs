import { test } from "node:test";
import assert from "node:assert/strict";
import { fingerprint, mergeWorkspace, sameWorkspace } from "../src/lib/workspace-merge.ts";

const empty = () => ({
  version: 2, creations: [], brandProfiles: [], activeProfileId: null, feedback: [], published: [], inspirations: [],
  planned: [], usage: { month: "2026-12", generations: 0 }, plan: "free", profile: { name: "" }, preferences: { usePerformanceInsights: true },
});
const draft = (id, title = id, day = 1, edited = day) => ({
  id, title, createdAt: `2026-12-0${day}T00:00:00Z`, updatedAt: `2026-12-0${edited}T00:00:00Z`,
});
const ws = (...creations) => ({ ...empty(), creations });
const titles = (w) => w.creations.map((c) => c.title);

test("first sign-in combines this browser's drafts with the account's", () => {
  assert.deepEqual(titles(mergeWorkspace(null, ws(draft("a", "a", 1)), ws(draft("b", "b", 2)))), ["b", "a"]);
});
test("a new device with nothing on it takes everything from the account", () => {
  const remote = { ...ws(draft("a")), plan: "pro", profile: { name: "Maya" } };
  assert.ok(sameWorkspace(mergeWorkspace(null, empty(), remote), remote));
});
test("a deletion on either device sticks", () => {
  const synced = ws(draft("a"), draft("b"));
  const base = fingerprint(synced);
  assert.deepEqual(titles(mergeWorkspace(base, ws(draft("a")), synced)), ["a"]);
  assert.deepEqual(titles(mergeWorkspace(base, synced, ws(draft("a")))), ["a"]);
});
test("an edit beats a deletion", () => {
  const base = fingerprint(ws(draft("a")));
  assert.deepEqual(titles(mergeWorkspace(base, ws(draft("a", "edited", 1, 2)), ws())), ["edited"]);
  assert.deepEqual(titles(mergeWorkspace(base, ws(), ws(draft("a", "edited", 1, 2)))), ["edited"]);
});
test("edits to different drafts on two devices are both kept", () => {
  const base = fingerprint(ws(draft("a"), draft("b")));
  const merged = mergeWorkspace(base, ws(draft("a", "A2", 1, 2), draft("b")), ws(draft("a"), draft("b", "B2", 1, 2)));
  assert.deepEqual(titles(merged).sort(), ["A2", "B2"]);
});
test("when the same draft was edited twice, the latest edit wins", () => {
  const base = fingerprint(ws(draft("a")));
  const older = ws(draft("a", "older", 1, 2));
  const newer = ws(draft("a", "newer", 1, 3));
  assert.deepEqual(titles(mergeWorkspace(base, older, newer)), ["newer"]);
  assert.deepEqual(titles(mergeWorkspace(base, newer, older)), ["newer"]);
});
test("both devices end up identical after syncing in turn", () => {
  const base = fingerprint(ws(draft("a"), draft("b"), draft("c")));
  const one = ws(draft("a", "A1", 1, 4), draft("c"), draft("d", "d", 5));
  const two = ws(draft("a", "A2", 1, 3), draft("b"), draft("e", "e", 6));
  const server = mergeWorkspace(base, one, two);
  assert.deepEqual(titles(server), ["e", "d", "A1"]);
  assert.ok(sameWorkspace(mergeWorkspace(base, two, server), server));
});
test("key order from the database isn't mistaken for an edit", () => {
  const base = fingerprint(ws({ id: "a", title: "t", createdAt: "x" }));
  assert.deepEqual(titles(mergeWorkspace(base, ws(), ws({ createdAt: "x", title: "t", id: "a" }))), []);
});
test("settings: a local change wins, otherwise the account's value is used", () => {
  const base = fingerprint(empty());
  const merged = mergeWorkspace(base, { ...empty(), plan: "pro" }, { ...empty(), profile: { name: "Maya" } });
  assert.equal(merged.plan, "pro");
  assert.equal(merged.profile.name, "Maya");
});
test("usage never goes down, and a new month resets it", () => {
  const u = (month, generations) => ({ ...empty(), usage: { month, generations } });
  assert.equal(mergeWorkspace(null, u("2026-12", 3), u("2026-12", 7)).usage.generations, 7);
  assert.deepEqual(mergeWorkspace(null, u("2027-01", 1), u("2026-12", 7)).usage, { month: "2027-01", generations: 1 });
});
test("the active brand profile always exists", () => {
  const remote = { ...empty(), brandProfiles: [{ id: "p2", createdAt: "2026-12-02" }], activeProfileId: "gone" };
  assert.equal(mergeWorkspace(null, empty(), remote).activeProfileId, "p2");
});
