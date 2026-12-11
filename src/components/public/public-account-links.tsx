"use client";

import { useEffect, useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { getJson } from "@/lib/api";

/** "Open app" when signed in, otherwise Sign in / Join. Fetched client-side so public pages stay static-friendly. */
export function PublicAccountLinks() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    getJson<{ user: unknown }>("/api/me").then((r) => setSignedIn(r.ok ? Boolean(r.user) : false));
  }, []);
  if (signedIn === null) return <div className="h-8 w-28" />;
  if (signedIn) {
    return (
      <LinkButton href="/app/feed" size="sm">
        Open app
      </LinkButton>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <LinkButton href="/sign-in" variant="ghost" size="sm">
        Sign in
      </LinkButton>
      <LinkButton href="/sign-up" size="sm">
        Join free
      </LinkButton>
    </div>
  );
}
