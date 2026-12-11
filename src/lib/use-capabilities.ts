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
};

let cached: Capabilities | null = null;
let inflight: Promise<Capabilities | null> | null = null;

/** Which server integrations are configured. `null` while loading. */
export function useCapabilities(): Capabilities | null {
  const [caps, setCaps] = useState<Capabilities | null>(cached);
  useEffect(() => {
    if (cached) return;
    inflight ??= fetch("/api/capabilities")
      .then((r) => (r.ok ? (r.json() as Promise<Capabilities>) : null))
      .catch(() => null);
    let alive = true;
    inflight.then((c) => {
      if (c) cached = c;
      if (alive) setCaps(c);
    });
    return () => {
      alive = false;
    };
  }, []);
  return caps;
}
