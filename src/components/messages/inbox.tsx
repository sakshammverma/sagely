"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { LinkButton } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { Avatar } from "@/components/social/avatar";
import { SignInCard } from "@/components/room/room-shell";
import type { MatchSummary } from "@/components/room/types";
import { getJson } from "@/lib/api";
import { cn, formatRelative } from "@/lib/utils";

type Data = { member: boolean; conversations: MatchSummary[] };

export function Inbox() {
  const [data, setData] = useState<Data | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = useRef<AbortController | null>(null);

  // Only the latest request counts, so a slow answer can’t replace a newer one.
  const load = useCallback(async () => {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    const r = await getJson<Data>("/api/messages", ctrl.signal);
    if (ctrl.signal.aborted) return;
    setSignedOut(!r.ok && r.error.code === "unauthorized");
    if (r.ok) setData({ member: r.member, conversations: r.conversations });
    setError(r.ok ? null : r.error.message);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 15_000);
    return () => {
      request.current?.abort();
      clearInterval(t);
    };
  }, [load]);

  return (
    <>
      <PageHeader title="Messages" description="Private conversations with your matches from The Room." />
      {signedOut ? (
        <SignInCard next="/app/messages" />
      ) : !data ? (
        error ? (
          <LoadError title="Couldn’t load your messages" message={error} onRetry={load} />
        ) : (
          <Skeleton className="h-72 rounded-3xl" />
        )
      ) : !data.conversations.length ? (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState
            icon={<MessageCircle className="size-5" />}
            title="No conversations yet"
            description={
              data.member
                ? "When you and someone both like each other in The Room, your chat appears here."
                : "Messages open up when you match with someone in The Room — an opt-in space for verified adults."
            }
            action={<LinkButton href="/app/room">{data.member ? "Discover people" : "Learn about The Room"}</LinkButton>}
          />
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {data.conversations.map((c) => (
            <li key={c.conversationId}>
              <Link href={`/app/messages/${c.conversationId}`} className="relative flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-cream/60 focus-visible:outline-offset-[-2px] sm:px-5">
                <Avatar src={c.photoUrl} name={c.displayName} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <p className={cn("truncate text-[14.5px] text-ink", c.unread ? "font-semibold" : "font-medium")}>{c.displayName}</p>
                    <span className="ml-auto shrink-0 text-[12px] text-faint">
                      {formatRelative(c.lastMessage?.createdAt ?? c.matchedAt)}
                    </span>
                  </div>
                  <p className={cn("truncate text-[13px]", c.unread ? "text-ink" : "text-muted")}>
                    {c.lastMessage
                      ? `${c.lastMessage.fromMe ? "You: " : ""}${c.lastMessage.body || (c.lastMessage.hasAttachment ? "Sent an attachment" : "")}`
                      : "New match — say hello"}
                  </p>
                </div>
                {c.unread ? (
                  <>
                    <span aria-hidden className="grid min-w-5 shrink-0 place-items-center rounded-full bg-wine px-1.5 text-[11px] font-semibold leading-5 text-[#fbfaf5]">
                      {c.unread > 99 ? "99+" : c.unread}
                    </span>
                    <span className="sr-only">
                      {c.unread} unread {c.unread === 1 ? "message" : "messages"}
                    </span>
                  </>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
