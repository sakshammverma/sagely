"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Heart, Inbox, LogIn, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { LinkButton } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { getJson } from "@/lib/api";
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
  return { state, signedOut, error, reload };
}

const TABS = [
  { href: "/app/room", label: "Discover", icon: Sparkles },
  { href: "/app/room/requests", label: "Requests", icon: Inbox },
  { href: "/app/room/matches", label: "Matches", icon: Heart },
  { href: "/app/room/profile", label: "My Room profile", icon: UserRound },
];

/**
 * Wraps every Room page: requires sign-in, runs onboarding (consent → age
 * verification → profile) and only then renders the page.
 */
export function RoomGate({ children }: { children: (state: RoomStateResult, reload: () => void) => ReactNode }) {
  const { state, signedOut, error, reload } = useRoomState();
  const pathname = usePathname();

  if (signedOut) {
    return (
      <>
        <RoomHeader />
        <SignInCard next={pathname || "/app/room"} />
      </>
    );
  }
  if (error) {
    return (
      <>
        <RoomHeader />
        <p className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-[14px] text-danger">{error}</p>
      </>
    );
  }
  if (!state) {
    return (
      <>
        <RoomHeader />
        <div className="space-y-4">
          <Skeleton className="h-10 w-96 max-w-full rounded-xl" />
          <Skeleton className="h-[420px] rounded-3xl" />
        </div>
      </>
    );
  }
  if (state.suspended) {
    return (
      <>
        <RoomHeader />
        <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">
          Your account is suspended, so The Room isn’t available.
        </p>
      </>
    );
  }
  if (state.status !== "ready") {
    return (
      <>
        <RoomHeader />
        <Onboarding state={state} onDone={reload} />
      </>
    );
  }
  return (
    <>
      <RoomHeader verified />
      <RoomTabs pathname={pathname ?? ""} />
      {!state.profile?.active ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-[13.5px] text-ink-soft">
          Your Room profile is paused — nobody can discover you, and you can’t browse. Matches and chats still work.
          <LinkButton href="/app/room/profile" size="sm" variant="secondary">
            Resume
          </LinkButton>
        </div>
      ) : null}
      {children(state, reload)}
    </>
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
  return (
    <nav className="thin-scroll -mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1" aria-label="The Room">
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
