"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getJson } from "@/lib/api";
import { signOut as authSignOut } from "@/lib/auth-client";

export type Me = {
  user: { id: string; name: string; email: string } | null;
  profile: { username: string; displayName: string; avatarUrl: string | null } | null;
  unread: { notifications: number; messages: number };
};

type Ctx = { data: Me | null; loading: boolean; refresh: () => void; signOut: () => Promise<void> };

const MeContext = createContext<Ctx>({ data: null, loading: true, refresh: () => {}, signOut: async () => {} });

/** Session + unread counters for the shell. Polls every 45s while the tab is visible. */
export function MeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [data, setData] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<Me>("/api/me", ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      setData(res.ok ? { user: res.user, profile: res.profile, unread: res.unread } : null);
      setLoading(false);
    });
    return () => ctrl.abort();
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

  const refresh = useCallback(() => setTick((n) => n + 1), []);
  const signOut = useCallback(async () => {
    await authSignOut();
    setData((d) => (d ? { ...d, user: null, profile: null, unread: { notifications: 0, messages: 0 } } : d));
    router.push("/app");
    router.refresh();
  }, [router]);

  return <MeContext.Provider value={{ data, loading, refresh, signOut }}>{children}</MeContext.Provider>;
}

export function useMe() {
  return useContext(MeContext);
}
