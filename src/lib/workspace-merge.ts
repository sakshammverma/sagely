/**
 * Three-way merge for the studio workspace, so the same account can be used on
 * several devices without one overwriting another.
 *
 * `base` is a fingerprint of what this device last synced: a hash per item.
 * Comparing it with the local and remote copies tells apart "added here",
 * "deleted there" and "edited on both". When the same item was edited on both
 * sides the most recent edit wins; an edit always beats a deletion.
 *
 * Pure and framework-free: see tests/workspace-merge.test.mjs.
 */
import type { WorkspaceState } from "./store";

const LISTS = ["creations", "brandProfiles", "feedback", "published", "inspirations", "planned"] as const;
const FIELDS = ["activeProfileId", "plan", "profile", "preferences"] as const;
type ListKey = (typeof LISTS)[number];
type FieldKey = (typeof FIELDS)[number];
type Item = { id: string; createdAt?: string; updatedAt?: string; date?: string };

export type SyncBase = {
  lists: Record<ListKey, Record<string, string>>;
  fields: Record<FieldKey, string>;
};

/** JSON with sorted keys: PostgreSQL's jsonb doesn't keep key order. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => canonical(x ?? null)).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** 53-bit string hash (cyrb53): plenty to detect a changed item. */
function hash(s: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const print = (v: unknown) => hash(canonical(v));

export function fingerprint(ws: WorkspaceState): SyncBase {
  return {
    lists: Object.fromEntries(
      LISTS.map((k) => [k, Object.fromEntries((ws[k] as Item[]).map((i) => [i.id, print(i)]))]),
    ) as SyncBase["lists"],
    fields: Object.fromEntries(FIELDS.map((k) => [k, print(ws[k])])) as SyncBase["fields"],
  };
}

/** Whether two workspaces hold the same data, ignoring item order. */
export function sameWorkspace(a: WorkspaceState, b: WorkspaceState): boolean {
  return canonical(fingerprint(a)) === canonical(fingerprint(b)) && canonical(a.usage) === canonical(b.usage);
}

function mergeList<T extends Item>(base: Record<string, string>, local: T[], remote: T[]): T[] {
  const remoteById = new Map(remote.map((i) => [i.id, i]));
  const localIds = new Set(local.map((i) => i.id));
  const out: T[] = [];

  for (const l of local) {
    const r = remoteById.get(l.id);
    const synced = base[l.id];
    if (!r) {
      // New here, or deleted there. Keep it unless it's unchanged since the last sync.
      if (synced === undefined || print(l) !== synced) out.push(l);
      continue;
    }
    const lp = print(l);
    const rp = print(r);
    if (lp === rp || rp === synced) out.push(l);
    else if (lp === synced) out.push(r);
    else out.push((r.updatedAt ?? "") > (l.updatedAt ?? "") ? r : l);
  }
  for (const r of remote) {
    if (localIds.has(r.id)) continue;
    // New there, or deleted here.
    if (base[r.id] === undefined || print(r) !== base[r.id]) out.push(r);
  }
  return out;
}

const newestFirst = (a: Item, b: Item) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
const oldestFirst = (a: Item, b: Item) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "");

/** `base` is null the first time a device syncs: both sides are combined and nothing is dropped. */
export function mergeWorkspace(base: SyncBase | null, local: WorkspaceState, remote: WorkspaceState): WorkspaceState {
  const list = <K extends ListKey>(k: K) =>
    mergeList(base?.lists[k] ?? {}, local[k] as Item[], remote[k] as Item[]) as unknown as WorkspaceState[K];
  // With no base, the account's settings win over whatever this browser had.
  const field = <K extends FieldKey>(k: K): WorkspaceState[K] =>
    base && print(local[k]) !== base.fields[k] ? local[k] : remote[k];

  const brandProfiles = [...list("brandProfiles")].sort(oldestFirst);
  const active = field("activeProfileId");
  const profile = field("profile");
  return {
    version: 2,
    creations: [...list("creations")].sort(newestFirst),
    brandProfiles,
    activeProfileId: brandProfiles.some((p) => p.id === active) ? active : (brandProfiles[0]?.id ?? null),
    feedback: [...list("feedback")].sort(newestFirst).slice(0, 500),
    published: [...list("published")].sort(newestFirst),
    inspirations: [...list("inspirations")].sort(newestFirst),
    planned: [...list("planned")].sort((a, b) => a.date.localeCompare(b.date)),
    usage:
      local.usage.month === remote.usage.month
        ? { month: local.usage.month, generations: Math.max(local.usage.generations, remote.usage.generations) }
        : local.usage.month > remote.usage.month
          ? local.usage
          : remote.usage,
    plan: field("plan"),
    profile: profile.name ? profile : local.profile,
    preferences: field("preferences"),
  };
}
