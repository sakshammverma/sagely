"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getJson, requestJson } from "@/lib/api";
import type { CollectionDTO, OwnerBookmarkDTO } from "./types";

/** The user's local calendar date (YYYY-MM-DD). */
export function localToday(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${date}T00:00:00Z`);
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/** Owner's collections with a manual refresh. */
export function useCollections(enabled: boolean) {
  const [collections, setCollections] = useState<CollectionDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    getJson<{ collections: CollectionDTO[] }>("/api/collections", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setCollections(r.collections);
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [enabled, tick]);
  const refresh = useCallback(() => {
    setError(null);
    setTick((n) => n + 1);
  }, []);
  return { collections, error, refresh, setCollections };
}

/**
 * For dialogs that are unmounted instead of closed: the browser only gives focus back on close(),
 * so return it to whatever opened the dialog.
 */
export function useReturnFocus() {
  const opener = useRef<Element | null>(null);
  // A layout effect runs before the dialog's own effect moves focus inside it.
  useLayoutEffect(() => {
    opener.current ??= document.activeElement;
    return () => {
      const el = opener.current;
      if (el instanceof HTMLElement && el.isConnected) setTimeout(() => el.focus({ preventScroll: true }), 0);
    };
  }, []);
}

export function patchBookmark(id: string, body: Record<string, unknown>) {
  return requestJson<{ bookmark: OwnerBookmarkDTO }>("PATCH", `/api/bookmarks/${id}`, body);
}

export function removeBookmark(id: string) {
  return requestJson<object>("DELETE", `/api/bookmarks/${id}`);
}

export function logToToday(bookmarkId: string, reaction = "") {
  return requestJson<{ logId: string }>("POST", "/api/feed/logs", { bookmarkId, localDate: localToday(), reaction });
}

export function shareUrl(path: string) {
  return typeof window === "undefined" ? path : `${window.location.origin}${path}`;
}
