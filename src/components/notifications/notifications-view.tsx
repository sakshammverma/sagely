"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Heart, LogIn, MessageCircle, ShieldCheck, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { Button, LinkButton } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/social/avatar";
import type { NotificationItem } from "@/components/room/types";
import { getJson, requestJson } from "@/lib/api";
import { ROOM_ENABLED } from "@/lib/flags";
import { cn, formatRelative } from "@/lib/utils";

const ICONS = {
  follow: UserPlus,
  room_like: Heart,
  room_match: Heart,
  room_message: MessageCircle,
  report_update: ShieldCheck,
} as const;

export function NotificationsView() {
  const { data: me, refresh: refreshMe } = useMe();
  const toast = useToast();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Only the latest request counts, so a slow answer can’t replace a newer one.
  const load = useCallback(async () => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    const r = await getJson<{ notifications: NotificationItem[] }>("/api/notifications", ctrl.signal);
    if (ctrl.signal.aborted) return;
    setSignedOut(!r.ok && r.error.code === "unauthorized");
    if (r.ok) setItems(r.notifications);
    setError(r.ok ? null : r.error.message);
  }, []);

  // The shell polls the unread count; when it changes, this list is out of date.
  const badge = me?.unread.notifications;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
    return () => request.current?.abort();
  }, [load, badge]);

  async function markRead(sel: { all: true } | { ids: string[] }) {
    // A list requested before this would bring the unread marks back.
    request.current?.abort();
    setItems((list) => list?.map((n) => ("all" in sel || sel.ids.includes(n.id) ? { ...n, read: true } : n)) ?? list);
    const r = await requestJson("POST", "/api/notifications/read", sel);
    if (!r.ok) {
      toast(r.error.message, "error");
      void load();
      return;
    }
    refreshMe();
  }

  const unread = items?.filter((n) => !n.read).length ?? 0;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={ROOM_ENABLED ? "Follows, Room requests, matches and messages." : "New followers and updates on your reports."}
        actions={
          unread ? (
            <Button
              variant="secondary"
              size="sm"
              leading={<CheckCheck className="size-4" />}
              onClick={() => {
                // This button goes away once everything is read.
                listRef.current?.focus({ preventScroll: true });
                void markRead({ all: true });
              }}
            >
              Mark all read
            </Button>
          ) : null
        }
      />
      {signedOut ? (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState
            icon={<Bell className="size-5" />}
            title="Sign in to see your notifications"
            description="They’re kept with your account."
            action={
              <LinkButton href="/sign-in?next=%2Fapp%2Fnotifications" leading={<LogIn className="size-4" />}>
                Sign in
              </LinkButton>
            }
          />
        </div>
      ) : !items ? (
        error ? (
          <LoadError title="Couldn’t load your notifications" message={error} onRetry={load} />
        ) : (
          <Skeleton className="h-72 rounded-3xl" />
        )
      ) : !items.length ? (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState icon={<Bell className="size-5" />} title="You’re all caught up" description={ROOM_ENABLED ? "When someone follows you or connects with you in The Room, you’ll see it here." : "When someone follows you, you’ll see it here."} />
        </div>
      ) : (
        <ul ref={listRef} tabIndex={-1} aria-label="Notifications" className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {items.map((n) => {
            const Icon = ICONS[n.kind] ?? Bell;
            const body = (
              <>
                <span className="relative shrink-0">
                  {n.actor ? (
                    <Avatar src={n.actor.avatarUrl} name={n.actor.name} size={42} />
                  ) : (
                    <span className="grid size-[42px] place-items-center rounded-full bg-cream text-muted">
                      <Icon className="size-4" />
                    </span>
                  )}
                  {n.actor ? (
                    <span className="absolute -bottom-0.5 -right-0.5 grid size-5 place-items-center rounded-full border-2 border-surface bg-primary text-[#fbfaf5]">
                      <Icon className="size-2.5" />
                    </span>
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block break-words text-[14px]", n.read ? "text-ink-soft" : "font-medium text-ink")}>{n.text}</span>
                  <span className="block text-[12px] text-faint">{formatRelative(n.createdAt)}</span>
                </span>
                {!n.read ? (
                  <>
                    <span className="size-2 shrink-0 rounded-full bg-wine" aria-hidden />
                    <span className="sr-only">Unread</span>
                  </>
                ) : null}
              </>
            );
            const cls = "relative flex items-center gap-3.5 px-4 py-3.5 transition focus-visible:outline-offset-[-2px] sm:px-5";
            return (
              <li key={n.id} tabIndex={-1} className="focus-visible:outline-offset-[-2px]">
                {n.href ? (
                  <Link href={n.href} onClick={() => !n.read && markRead({ ids: [n.id] })} className={cn(cls, "hover:bg-cream/60", !n.read && "bg-accent/20")}>
                    {body}
                  </Link>
                ) : n.read ? (
                  <div className={cls}>{body}</div>
                ) : (
                  <button
                    type="button"
                    title="Mark as read"
                    onClick={(e) => {
                      // Nothing to press once it’s read, so the row takes the focus.
                      e.currentTarget.closest("li")?.focus();
                      void markRead({ ids: [n.id] });
                    }}
                    className={cn(cls, "w-full bg-accent/20 text-left hover:bg-cream/60")}
                  >
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
