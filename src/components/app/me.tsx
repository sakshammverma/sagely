"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getJson } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { signOut as authSignOut, unreachable } from "@/lib/auth-client";
import { finishSync, startSync, stopSync } from "@/lib/workspace-sync";

export type Me = {
  user: { id: string; name: string; email: string; emailVerified: boolean } | null;
  profile: { username: string; displayName: string; avatarUrl: string | null } | null;
  unread: { notifications: number; messages: number };
};

type Ctx = { data: Me | null; loading: boolean; refresh: () => void; signOut: () => Promise<void> };

const MeContext = createContext<Ctx>({ data: null, loading: true, refresh: () => {}, signOut: async () => {} });

/** Session + unread counters for the shell. Polls every 45s while the tab is visible. */
export function MeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    getJson<Me>("/api/me", ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      setLoading(false);
      if (res.ok) setData({ user: res.user, profile: res.profile, unread: res.unread });
      // A network blip isn't a sign-out: keep what we know and check again soon.
      else retry = setTimeout(() => setTick((n) => n + 1), 15_000);
    });
    return () => {
      ctrl.abort();
      clearTimeout(retry);
    };
  }, [tick]);

  useEffect(() => {
    if (!data?.user) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") setTick((n) => n + 1);
    }, 45_000);
    const onFocus = () => setTick((n) => n + 1);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [data?.user]);

  // Back the studio up to the account while signed in.
  const userId = data?.user?.id;
  useEffect(() => {
    if (!userId) return;
    startSync(userId);
    return stopSync;
  }, [userId]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const signOut = useCallback(async () => {
    await finishSync();
    const res = await authSignOut().catch(unreachable);
    if (res.error) {
      // Still signed in: finishSync() emptied this browser, so bring the workspace back.
      if (userId) startSync(userId);
      toast("Couldn’t sign you out. Check your connection and try again.", "error");
      return;
    }
    setData((d) => (d ? { ...d, user: null, profile: null, unread: { notifications: 0, messages: 0 } } : d));
    router.push("/app");
    router.refresh();
  }, [router, toast, userId]);

  return <MeContext.Provider value={{ data, loading, refresh, signOut }}>{children}</MeContext.Provider>;
}

export function useMe() {
  return useContext(MeContext);
}
