"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Heart, HeartOff, MessageCircle } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadError } from "@/components/ui/load-error";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/social/avatar";
import { getJson, requestJson } from "@/lib/api";
import { formatRelative } from "@/lib/utils";
import type { MatchSummary } from "./types";

export function Matches() {
  const toast = useToast();
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<MatchSummary | null>(null);
  const [tick, setTick] = useState(0);
  const region = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ matches: MatchSummary[] }>("/api/room/matches", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setMatches(r.matches);
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [tick]);

  // The button that opened the dialog went with the match, so keep focus on the list.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    region.current?.focus({ preventScroll: true });
  }, [matches]);

  async function unmatch() {
    if (!confirm) return;
    const r = await requestJson("POST", `/api/room/matches/${confirm.matchId}/unmatch`);
    if (!r.ok && r.error.code !== "not_found") return toast(r.error.message, "error");
    moved.current = true;
    setMatches((m) => (m ? m.filter((x) => x.matchId !== confirm.matchId) : m));
    toast(`Unmatched with ${confirm.displayName}`);
    setConfirm(null);
  }

  if (!matches) {
    if (!error) return <Skeleton className="h-64 rounded-3xl" />;
    return (
      <LoadError
        title="Couldn’t load your matches"
        message={error}
        onRetry={() => {
          setError(null);
          setTick((n) => n + 1);
        }}
      />
    );
  }

  return (
    <div ref={region} tabIndex={-1} role="group" aria-label="Matches">
      {matches.length ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matches.map((m) => (
              <li key={m.matchId} className="flex flex-col rounded-3xl border border-line bg-surface p-4 shadow-soft">
                <div className="flex items-center gap-3">
                  <Avatar src={m.photoUrl} name={m.displayName} size={52} />
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium text-ink">{m.displayName}</p>
                    <p className="text-[12.5px] text-muted">
                      Matched {formatRelative(m.matchedAt)}
                      {m.compatibility != null ? ` · ${m.compatibility}% in common` : ""}
                    </p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 min-h-10 break-words text-[13px] text-ink-soft">
                  {m.lastMessage
                    ? `${m.lastMessage.fromMe ? "You: " : ""}${m.lastMessage.body || (m.lastMessage.hasAttachment ? "Shared a save" : "")}`
                    : "No messages yet — say hello."}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <LinkButton href={`/app/messages/${m.conversationId}`} size="sm" leading={<MessageCircle className="size-4" />}>
                    {m.unread ? `Chat (${m.unread} new)` : "Chat"}
                    <span className="sr-only"> with {m.displayName}</span>
                  </LinkButton>
                  <Button variant="ghost" size="sm" className="ml-auto" leading={<HeartOff className="size-4" />} onClick={() => setConfirm(m)}>
                    Unmatch<span className="sr-only"> {m.displayName}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-[12px] text-faint">
            Looking for a conversation? All chats are in <Link href="/app/messages" className="underline">Messages</Link>.
          </p>
        </>
      ) : (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState
            icon={<Heart className="size-5" />}
            title="No matches yet"
            description="When you and someone else both like each other, you’ll match and can start chatting."
            action={<LinkButton href="/app/room">Discover people</LinkButton>}
          />
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={`Unmatch ${confirm?.displayName ?? ""}?`}
        description="The conversation closes for both of you and you won’t appear in each other’s Room again. This can’t be undone."
        confirmLabel="Unmatch"
        onConfirm={unmatch}
      />
    </div>
  );
}
