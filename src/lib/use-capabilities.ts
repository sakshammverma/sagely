"use client";

import { useEffect, useState } from "react";

export type Capabilities = {
  ai: boolean;
  transcripts: boolean;
  audioTranscription: boolean;
  instagramMetadata: boolean;
  linkedin: boolean;
  x: boolean;
  imageGeneration: boolean;
  email: boolean;
};

let cached: Capabilities | null = null;
let inflight: Promise<Capabilities | null> | null = null;

/** Which server integrations are configured. `null` while loading. */
export function useCapabilities(): Capabilities | null {
  const [caps, setCaps] = useState<Capabilities | null>(cached);
  useEffect(() => {
    if (cached) return;
    let alive = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      inflight ??= fetch("/api/capabilities")
        .then((r) => (r.ok ? (r.json() as Promise<Capabilities>) : null))
        .catch(() => null);
      inflight.then((c) => {
        if (c) cached = c;
        else inflight = null;
        if (!alive) return;
        if (c) setCaps(c);
        else retry = setTimeout(load, 10_000);
      });
    };
    load();
    return () => {
      alive = false;
      clearTimeout(retry);
    };
  }, []);
  return caps;
}
