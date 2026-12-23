"use client";

/**
 * Keeps the local-first workspace (lib/store.ts) backed up to the signed-in
 * account and in step with other devices. The browser copy stays the source
 * for the UI, so the studio keeps working offline and signed out; this module
 * pulls, merges and pushes in the background through /api/workspace.
 */

import { useSyncExternalStore } from "react";
import { getJson, requestJson } from "./api";
import { normalizeWorkspace, workspace, WORKSPACE_KEY, type WorkspaceState } from "./store";
import { fingerprint, mergeWorkspace, sameWorkspace, type SyncBase } from "./workspace-merge";

const META_KEY = "sagely.sync.v1";
const PUSH_DELAY_MS = 1500;
const RETRY_MS = 30_000;
const PULL_EVERY_MS = 60_000;

type Meta = { userId: string; revision: number; base: SyncBase };
export type SyncStatus = { state: "off" | "syncing" | "synced" | "error"; message?: string };

let userId: string | null = null;
let status: SyncStatus = { state: "off" };
let running: Promise<boolean> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastPull = 0;
/** True while this module writes merged data, so it doesn't react to itself. */
let applying = false;
let unsubscribe: (() => void) | null = null;

const listeners = new Set<() => void>();
const OFF: SyncStatus = { state: "off" };

function setStatus(next: SyncStatus) {
  if (next.state === status.state && next.message === status.message) return;
  status = next;
  listeners.forEach((l) => l());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
    () => OFF,
  );
}

function readMeta(): Meta | null {
  try {
    return JSON.parse(window.localStorage.getItem(META_KEY) ?? "null") as Meta | null;
  } catch {
    return null;
  }
}
function writeMeta(m: Meta | null) {
  try {
    if (m) window.localStorage.setItem(META_KEY, JSON.stringify(m));
    else window.localStorage.removeItem(META_KEY);
  } catch {
    // Storage full: the next sync simply merges from scratch.
  }
}

const parkedKey = (id: string) => `${WORKSPACE_KEY}.user.${id}`;

/** This browser holds another account's workspace: set it aside before using this one. */
function parkOther(from: string) {
  try {
    window.localStorage.setItem(parkedKey(from), workspace.exportJson());
  } catch {
    // Without room to park it safely, leave the data alone and don't sync it to the wrong account.
    throw new Error("This browser is out of storage space, so your drafts can’t sync here.");
  }
  replace(normalizeWorkspace({}));
  writeMeta(null);
}

/** Bring back anything set aside for this account when an earlier sign-out couldn't save it. */
function unpark(id: string) {
  const raw = window.localStorage.getItem(parkedKey(id));
  if (!raw) return;
  try {
    replace(mergeWorkspace(null, workspace.get(), normalizeWorkspace(JSON.parse(raw) as Partial<WorkspaceState>)));
  } finally {
    window.localStorage.removeItem(parkedKey(id));
  }
}

function replace(next: WorkspaceState) {
  applying = true;
  try {
    workspace.replace(next);
  } finally {
    applying = false;
  }
}

async function cycle(): Promise<boolean> {
  const uid = userId;
  if (!uid) return false;
  setStatus({ state: "syncing" });

  for (let attempt = 0; attempt < 4; attempt++) {
    const meta = readMeta();
    const res = await getJson<{ revision: number; data: unknown }>("/api/workspace");
    if (userId !== uid) return false;
    if (!res.ok) {
      setStatus({ state: "error", message: res.error.message });
      return false;
    }
    lastPull = Date.now();

    // Read the local copy only now, so edits made while waiting are included.
    const local = workspace.get();
    const remote = res.data ? normalizeWorkspace(res.data as Partial<WorkspaceState>) : null;
    const merged = remote ? mergeWorkspace(meta?.base ?? null, local, remote) : local;
    if (!sameWorkspace(merged, local)) replace(merged);
    if (remote && sameWorkspace(merged, remote)) {
      writeMeta({ userId: uid, revision: res.revision, base: fingerprint(merged) });
      setStatus({ state: "synced" });
      return true;
    }

    const put = await requestJson<{ revision: number }>("PUT", "/api/workspace", { baseRevision: res.revision, data: merged });
    if (userId !== uid) return false;
    if (put.ok) {
      writeMeta({ userId: uid, revision: put.revision, base: fingerprint(merged) });
      setStatus({ state: "synced" });
      return true;
    }
    if (put.error.code !== "conflict") {
      setStatus({ state: "error", message: put.error.message });
      return false;
    }
    // Another device saved first: remember what we merged, then go again.
    if (remote) writeMeta({ userId: uid, revision: res.revision, base: fingerprint(remote) });
  }
  setStatus({ state: "error", message: "Couldn’t sync just now. We’ll keep trying." });
  return false;
}

/** Runs one sync at a time; changes made meanwhile trigger another round. */
function sync(): Promise<boolean> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let ok = false;
    do {
      again = false;
      ok = await cycle();
    } while (again && ok);
    return ok;
  })().finally(() => {
    running = null;
    if (status.state === "error") schedule(RETRY_MS);
  });
  return running;
}

function schedule(ms: number) {
  if (!userId) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void sync();
  }, ms);
}

function onVisible() {
  if (document.visibilityState === "visible" && Date.now() - lastPull > PULL_EVERY_MS) void sync();
}

export function startSync(id: string) {
  if (userId === id) return;
  stopSync();
  try {
    const owner = readMeta()?.userId;
    if (owner && owner !== id) parkOther(owner);
    unpark(id);
  } catch (err) {
    setStatus({ state: "error", message: (err as Error).message });
    return;
  }
  userId = id;
  unsubscribe = workspace.subscribe(() => {
    if (applying) return;
    if (running) again = true;
    else schedule(PUSH_DELAY_MS);
  });
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onVisible);
  void sync();
}

export function stopSync() {
  userId = null;
  if (timer) clearTimeout(timer);
  timer = null;
  unsubscribe?.();
  unsubscribe = null;
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("online", onVisible);
  setStatus({ state: "off" });
}

/**
 * Call before signing out. Saves outstanding changes, then clears this browser
 * so the next person using it doesn't see them. If saving fails (offline), the
 * data is set aside for this account and restored at the next sign-in.
 */
export async function finishSync(): Promise<void> {
  const uid = userId;
  if (!uid) return;
  if (timer) clearTimeout(timer);
  timer = null;
  const saved = await sync();
  if (!saved) {
    try {
      window.localStorage.setItem(parkedKey(uid), workspace.exportJson());
    } catch {
      // No room to set it aside. Keep it in place rather than lose work.
      stopSync();
      return;
    }
  }
  stopSync();
  writeMeta(null);
  workspace.reset();
}

/** Call after the account is deleted: removes this browser's copy too. */
export function forgetSync(): void {
  const uid = userId ?? readMeta()?.userId;
  stopSync();
  writeMeta(null);
  if (uid) window.localStorage.removeItem(parkedKey(uid));
  workspace.reset();
}
