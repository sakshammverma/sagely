"use client";

import { useEffect } from "react";
import { postJson } from "@/lib/api";

/** Counts one real view toward trending (deduplicated server-side). Failures are ignored. */
export function RecapViewBeacon({ username, recapId }: { username: string; recapId: string }) {
  useEffect(() => {
    void postJson("/api/interactions", { kind: "recap_view", username, recapId });
  }, [username, recapId]);
  return null;
}
