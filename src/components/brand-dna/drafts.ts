"use client";

import { useEffect, useState } from "react";

const drafts = new Map<string, string>();

/**
 * Unsaved text that outlives its component, so switching profile or leaving the page doesn't lose it.
 * `null` means nothing has been typed.
 */
export function useDraft(key: string): [string | null, (v: string | null) => void] {
  const [value, setValue] = useState<string | null>(() => drafts.get(key) ?? null);
  return [
    value,
    (v) => {
      if (v === null) drafts.delete(key);
      else drafts.set(key, v);
      setValue(v);
    },
  ];
}

/** Browser prompt before a reload or tab close that would lose edits. */
export function useWarnOnUnload(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
