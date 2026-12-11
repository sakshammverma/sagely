"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { LinkButton } from "@/components/ui/button";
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

  useEffect(() => {
    let alive = true;
    const load = () =>
      getJson<Data>("/api/messages").then((r) => {
        if (!alive) return;
        if (r.ok) setData({ member: r.member, conversations: r.conversations });
        else if (r.error.code === "unauthorized") setSignedOut(true);
        else setError(r.error.message);
      });
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <>
      <PageHeader title="Messages" description="Private conversations with your matches from The Room." />
      {signedOut ? (
        <SignInCard next="/app/messages" />
      ) : error ? (
        <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">{error}</p>
      ) : !data ? (
        <Skeleton className="h-72 rounded-3xl" />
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
              <Link href={`/app/messages/${c.conversationId}`} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-cream/60 sm:px-5">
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
                      ? `${c.lastMessage.fromMe ? "You: " : ""}${c.lastMessage.body || (c.lastMessage.hasAttachment ? "Shared a save" : "")}`
                      : "New match — say hello"}
                  </p>
                </div>
                {c.unread ? (
                  <span className="grid min-w-5 place-items-center rounded-full bg-wine px-1.5 text-[11px] font-semibold leading-5 text-[#fbfaf5]">
                    {c.unread}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
