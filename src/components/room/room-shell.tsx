"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Heart, Inbox, LogIn, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button, LinkButton } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Onboarding } from "./onboarding";
import type { RoomState } from "./types";

export type RoomStateResult = RoomState & { suspended: boolean };

/** Loads the caller's Room state. `status: "signed_out"` when there's no session. */
export function useRoomState() {
  const [state, setState] = useState<RoomStateResult | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    getJson<RoomStateResult>("/api/room", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setState(r);
        setSignedOut(false);
        setError(null);
      } else if (r.error.code === "unauthorized") setSignedOut(true);
      else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const retry = useCallback(() => {
    setError(null);
    reload();
  }, [reload]);
  return { state, signedOut, error, reload, retry };
}

type Room = { state: RoomStateResult; reload: () => void };
const RoomContext = createContext<Room | null>(null);

/** Renders a Room page once RoomGate has let the member in, and nothing before that. */
export function RoomReady({ children }: { children: (state: RoomStateResult, reload: () => void) => ReactNode }) {
  const room = useContext(RoomContext);
  return room ? children(room.state, room.reload) : null;
}

const TABS = [
  { href: "/app/room", label: "Discover", icon: Sparkles },
  { href: "/app/room/requests", label: "Requests", icon: Inbox },
  { href: "/app/room/matches", label: "Matches", icon: Heart },
  { href: "/app/room/profile", label: "My Room profile", icon: UserRound },
];

/**
 * Wraps every Room page: requires sign-in, runs onboarding (consent → age
 * verification → profile) and only then lets RoomReady render the page. It sits
 * in the layout so switching tabs keeps the state and the tab bar in place.
 */
export function RoomGate({ children }: { children: ReactNode }) {
  const { state, signedOut, error, reload, retry } = useRoomState();
  const pathname = usePathname();
  const ready = state && !signedOut && !state.suspended && state.status === "ready" ? state : null;
  return (
    <>
      <RoomHeader verified={Boolean(ready)} />
      {signedOut ? (
        <SignInCard next={pathname || "/app/room"} />
      ) : !state ? (
        error ? (
          <LoadError title="Couldn’t load The Room" message={error} onRetry={retry} />
        ) : (
          <div className="space-y-4">
            <Skeleton className="h-10 w-96 max-w-full rounded-xl" />
            <Skeleton className="h-[420px] rounded-3xl" />
          </div>
        )
      ) : state.suspended ? (
        <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">
          Your account is suspended, so The Room isn’t available.
        </p>
      ) : (
        <>
          {ready ? <RoomTabs pathname={pathname ?? ""} /> : null}
          {/* A failed refresh must not replace the page (and any unsaved edits on it). */}
          {error ? <LoadError className="mb-5" title="Couldn’t refresh The Room" message={error} onRetry={retry} /> : null}
          {!ready ? <Onboarding state={state} onDone={reload} /> : !ready.profile?.active ? <PausedBanner onResumed={reload} /> : null}
        </>
      )}
      {/* Always rendered: Next can’t check a page segment that its layout leaves out. */}
      <RoomContext value={ready && { state: ready, reload }}>{children}</RoomContext>
    </>
  );
}

function PausedBanner({ onResumed }: { onResumed: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function resume() {
    setBusy(true);
    const r = await requestJson("PATCH", "/api/room/profile", { active: true });
    setBusy(false);
    if (!r.ok) return toast(r.error.message, "error");
    toast("Welcome back — you’re visible again");
    onResumed();
  }
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-[13.5px] text-ink-soft">
      Your Room profile is paused — nobody can discover you, and you can’t browse. Matches and chats still work.
      <Button size="sm" variant="secondary" loading={busy} onClick={resume}>
        Resume
      </Button>
    </div>
  );
}

function RoomHeader({ verified }: { verified?: boolean }) {
  return (
    <PageHeader
      eyebrow={
        <div className="flex items-center gap-2">
          <Badge tone="outline">18+ · Opt-in</Badge>
          {verified ? (
            <Badge tone="green" dot>
              Age verified
            </Badge>
          ) : null}
        </div>
      }
      title="The Room"
      description="Meet people through what you both love to save. Separate from your public profile, only for verified adults, and every connection is mutual."
    />
  );
}

function RoomTabs({ pathname }: { pathname: string }) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = nav.current;
    const tab = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !tab) return;
    const n = el.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    el.scrollLeft += t.left - n.left - (n.width - t.width) / 2;
  }, [pathname]);
  return (
    <nav ref={nav} className="thin-scroll -mx-1 -mt-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1 pt-1" aria-label="The Room">
      {TABS.map((t) => {
        const active = t.href === "/app/room" ? pathname === "/app/room" : pathname.startsWith(t.href);
        const Icon = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition",
              active ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
            )}
          >
            <Icon className="size-4" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SignInCard({ next }: { next: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-7 text-center shadow-soft">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent text-primary">
        <ShieldCheck className="size-6" />
      </div>
      <h2 className="font-display text-[28px] leading-tight">Sign in to enter The Room</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">
        The Room needs an account so we can verify you’re an adult and keep every connection mutual and safe.
      </p>
      <LinkButton href={`/sign-in?next=${encodeURIComponent(next)}`} className="mt-5" leading={<LogIn className="size-4" />}>
        Sign in
      </LinkButton>
    </div>
  );
}
