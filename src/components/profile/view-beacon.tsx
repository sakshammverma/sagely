"use client";

import { useEffect } from "react";

/**
 * Sends one view event per page per browser session. The server de-duplicates
 * per viewer per day and only counts currently-public content.
 */
export function ViewBeacon({
  kind,
  username,
  collectionId,
  recapId,
}: {
  kind: "profile_view" | "collection_view" | "recap_view";
  username: string;
  collectionId?: string;
  recapId?: string;
}) {
  useEffect(() => {
    const key = `sagely.view.${kind}.${username}.${collectionId ?? ""}.${recapId ?? ""}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage blocked — still send once per mount */
    }
    const body = JSON.stringify({ kind, username, collectionId, recapId });
    fetch("/api/interactions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, [kind, username, collectionId, recapId]);
  return null;
}
