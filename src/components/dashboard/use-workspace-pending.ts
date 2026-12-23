"use client";

import { useState } from "react";
import { useMe } from "@/components/app/me";
import { useHydrated } from "@/lib/store";
import { useSyncStatus } from "@/lib/workspace-sync";

/**
 * True until the saved data can be trusted: before hydration, and while a signed-in account’s first
 * sync on this page is still running. Show a skeleton rather than an empty state meanwhile.
 */
export function useWorkspacePending(): boolean {
  const hydrated = useHydrated();
  const me = useMe();
  const { state } = useSyncStatus();
  const [settled, setSettled] = useState(false);
  // Later background syncs mustn’t bring the skeleton back.
  if (!settled && (state === "synced" || state === "error")) setSettled(true);
  return !hydrated || (!settled && (me.loading || !!me.data?.user));
}
