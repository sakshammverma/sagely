"use client";

/**
 * Local-first workspace store.
 *
 * Everything the user creates in the studio is persisted in localStorage, so it
 * works signed out and offline. When someone is signed in, lib/workspace-sync.ts
 * backs it up to their account and merges changes from other devices.
 */

import { useSyncExternalStore } from "react";
import type {
  BrandProfile,
  BrandSample,
  GenerationFeedback,
  PublishedPost,
  SavedCreation,
  TargetPlatform,
} from "./types";
import type { PlanId } from "./plans";
import { getPlan } from "./plans";
import { uid } from "./utils";

export type Inspiration = {
  id: string;
  text: string;
  author: string;
  url: string;
  note: string;
  createdAt: string;
};

export type PlannedPost = {
  id: string;
  creationId: string | null;
  platform: TargetPlatform;
  text: string;
  /** ISO date-time of the planned slot */
  date: string;
  status: "planned";
};

export type WorkspaceState = {
  version: 2;
  creations: SavedCreation[];
  brandProfiles: BrandProfile[];
  activeProfileId: string | null;
  feedback: GenerationFeedback[];
  published: PublishedPost[];
  inspirations: Inspiration[];
  planned: PlannedPost[];
  usage: { month: string; generations: number };
  plan: PlanId;
  profile: { name: string };
  preferences: { usePerformanceInsights: boolean };
};

export const WORKSPACE_KEY = "sagely.workspace.v2";
const KEY = WORKSPACE_KEY;

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const EMPTY: WorkspaceState = {
  version: 2,
  creations: [],
  brandProfiles: [],
  activeProfileId: null,
  feedback: [],
  published: [],
  inspirations: [],
  planned: [],
  usage: { month: "", generations: 0 },
  plan: "free",
  profile: { name: "" },
  preferences: { usePerformanceInsights: true },
};

let cache: WorkspaceState | null = null;
const listeners = new Set<() => void>();

/** Fills gaps in stored or synced data so older copies keep working. */
export function normalizeWorkspace(parsed: Partial<WorkspaceState>): WorkspaceState {
  return {
    ...EMPTY,
    ...parsed,
    preferences: { ...EMPTY.preferences, ...(parsed.preferences ?? {}) },
    // "agency" was renamed to "creator".
    plan: (parsed.plan as string) === "agency" ? "creator" : (parsed.plan ?? EMPTY.plan),
    version: 2,
  };
}

function read(): WorkspaceState {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = normalizeWorkspace(raw ? (JSON.parse(raw) as Partial<WorkspaceState>) : {});
  } catch {
    cache = { ...EMPTY };
  }
  if (cache.usage.month !== currentMonth()) {
    cache = { ...cache, usage: { month: currentMonth(), generations: 0 } };
  }
  return cache;
}

function write(next: WorkspaceState) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Quota exceeded or private mode — keep in memory for this session.
  }
  listeners.forEach((l) => l());
}

function update(fn: (s: WorkspaceState) => WorkspaceState) {
  write(fn(read()));
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      cache = null;
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** React hook — returns the whole workspace (re-renders on change). */
export function useWorkspace(): WorkspaceState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** True after hydration; use to avoid flashing empty states on first paint. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/** The active brand profile (or null). */
export function useActiveProfile(): BrandProfile | null {
  const ws = useWorkspace();
  return ws.brandProfiles.find((p) => p.id === ws.activeProfileId) ?? ws.brandProfiles[0] ?? null;
}

const now = () => new Date().toISOString();

function patchProfile(s: WorkspaceState, id: string, fn: (p: BrandProfile) => BrandProfile): WorkspaceState {
  return {
    ...s,
    brandProfiles: s.brandProfiles.map((p) => (p.id === id ? { ...fn(p), updatedAt: now() } : p)),
  };
}

/* ── Actions ──────────────────────────────────────────────── */

export const workspace = {
  get: read,
  subscribe,
  /** Swap in a merged copy (sync only). */
  replace: write,

  /* Creations (generated_posts) */
  saveCreation(c: SavedCreation) {
    update((s) => {
      const exists = s.creations.some((x) => x.id === c.id);
      const creations = exists
        ? s.creations.map((x) => (x.id === c.id ? { ...c, updatedAt: now() } : x))
        : [c, ...s.creations];
      return { ...s, creations };
    });
  },
  removeCreation(id: string) {
    update((s) => ({
      ...s,
      creations: s.creations.filter((c) => c.id !== id),
      planned: s.planned.filter((p) => p.creationId !== id),
    }));
  },
  setTags(id: string, tags: string[]) {
    update((s) => ({ ...s, creations: s.creations.map((c) => (c.id === id ? { ...c, tags } : c)) }));
  },

  /* Usage + plan */
  recordGeneration() {
    update((s) => {
      const month = currentMonth();
      const generations = s.usage.month === month ? s.usage.generations + 1 : 1;
      return { ...s, usage: { month, generations } };
    });
  },
  remainingGenerations(): number {
    const s = read();
    return Math.max(0, getPlan(s.plan).generationsPerMonth - s.usage.generations);
  },
  setPlan(plan: PlanId) {
    update((s) => ({ ...s, plan }));
  },
  setProfileName(name: string) {
    update((s) => ({ ...s, profile: { ...s.profile, name } }));
  },
  setUsePerformanceInsights(v: boolean) {
    update((s) => ({ ...s, preferences: { ...s.preferences, usePerformanceInsights: v } }));
  },

  /* Brand profiles (user_brand_profiles / brand_voice_samples) */
  createProfile(name = "Personal brand"): string {
    const id = uid("bp");
    const p: BrandProfile = {
      id,
      name,
      createdAt: now(),
      updatedAt: now(),
      samples: [],
      dna: null,
      dnaVersion: 0,
      dnaUpdatedAt: null,
      samplesAtAnalysis: 0,
      notes: "",
      linkedin: null,
    };
    update((s) => ({ ...s, brandProfiles: [...s.brandProfiles, p], activeProfileId: s.activeProfileId ?? id }));
    return id;
  },
  /** Returns the active profile id, creating a default profile if none exists. */
  ensureProfile(): string {
    const s = read();
    const active = s.brandProfiles.find((p) => p.id === s.activeProfileId) ?? s.brandProfiles[0];
    return active ? active.id : workspace.createProfile();
  },
  renameProfile(id: string, name: string) {
    update((s) => patchProfile(s, id, (p) => ({ ...p, name })));
  },
  removeProfile(id: string) {
    update((s) => {
      const brandProfiles = s.brandProfiles.filter((p) => p.id !== id);
      return {
        ...s,
        brandProfiles,
        activeProfileId: s.activeProfileId === id ? (brandProfiles[0]?.id ?? null) : s.activeProfileId,
      };
    });
  },
  setActiveProfile(id: string | null) {
    update((s) => ({ ...s, activeProfileId: id }));
  },
  addSamples(profileId: string, samples: Omit<BrandSample, "id" | "addedAt">[]): number {
    const s = read();
    const profile = s.brandProfiles.find((p) => p.id === profileId);
    if (!profile) return 0;
    const limit = getPlan(s.plan).samplesPerProfile;
    const existing = new Set(profile.samples.map((x) => x.text.trim()));
    const fresh = samples
      .map((x) => ({ ...x, text: x.text.trim() }))
      .filter((x) => x.text.length >= 40 && !existing.has(x.text))
      .slice(0, Math.max(0, limit - profile.samples.length))
      .map((x) => ({ ...x, id: uid("smp"), addedAt: now() }));
    if (fresh.length) {
      update((st) => patchProfile(st, profileId, (p) => ({ ...p, samples: [...fresh, ...p.samples] })));
    }
    return fresh.length;
  },
  removeSample(profileId: string, sampleId: string) {
    update((s) => patchProfile(s, profileId, (p) => ({ ...p, samples: p.samples.filter((x) => x.id !== sampleId) })));
  },
  setDNA(profileId: string, dna: BrandProfile["dna"]) {
    update((s) =>
      patchProfile(s, profileId, (p) => ({
        ...p,
        dna,
        dnaVersion: p.dnaVersion + 1,
        dnaUpdatedAt: now(),
        samplesAtAnalysis: p.samples.length,
      })),
    );
  },
  /** Manual edits to the DNA (does not bump version or reset sample count). */
  editDNA(profileId: string, dna: NonNullable<BrandProfile["dna"]>) {
    update((s) => patchProfile(s, profileId, (p) => ({ ...p, dna })));
  },
  setNotes(profileId: string, notes: string) {
    update((s) => patchProfile(s, profileId, (p) => ({ ...p, notes })));
  },
  setLinkedIn(profileId: string, linkedin: BrandProfile["linkedin"]) {
    update((s) => patchProfile(s, profileId, (p) => ({ ...p, linkedin })));
  },

  /* Feedback (generation_feedback) */
  addFeedback(f: Omit<GenerationFeedback, "id" | "createdAt">) {
    update((s) => ({
      ...s,
      feedback: [
        { ...f, id: uid("fb"), createdAt: now() },
        ...s.feedback.filter((x) => !(x.variantId === f.variantId && x.creationId === f.creationId)),
      ].slice(0, 500),
    }));
  },

  /* Published posts + metrics (published_posts / post_performance_metrics) */
  addPublished(p: Omit<PublishedPost, "id" | "createdAt">): string {
    const id = uid("pub");
    update((s) => ({ ...s, published: [{ ...p, id, createdAt: now() }, ...s.published] }));
    return id;
  },
  updatePublished(id: string, patch: Partial<PublishedPost>) {
    update((s) => ({ ...s, published: s.published.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  },
  removePublished(id: string) {
    update((s) => ({ ...s, published: s.published.filter((p) => p.id !== id) }));
  },

  /* Inspiration + calendar */
  addInspiration(i: Omit<Inspiration, "id" | "createdAt">) {
    update((s) => ({
      ...s,
      inspirations: [{ ...i, id: uid("insp"), createdAt: now() }, ...s.inspirations],
    }));
  },
  removeInspiration(id: string) {
    update((s) => ({ ...s, inspirations: s.inspirations.filter((i) => i.id !== id) }));
  },
  planPost(p: Omit<PlannedPost, "id" | "status">) {
    update((s) => ({ ...s, planned: [...s.planned, { ...p, id: uid("plan"), status: "planned" }] }));
  },
  movePlanned(id: string, date: string) {
    update((s) => ({ ...s, planned: s.planned.map((p) => (p.id === id ? { ...p, date } : p)) }));
  },
  removePlanned(id: string) {
    update((s) => ({ ...s, planned: s.planned.filter((p) => p.id !== id) }));
  },

  /* Data portability */
  exportJson(): string {
    return JSON.stringify(read(), null, 2);
  },
  reset() {
    write({ ...EMPTY, usage: { month: currentMonth(), generations: 0 } });
  },
};
