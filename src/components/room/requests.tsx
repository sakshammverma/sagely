"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Inbox, MessageCircle, Send, X } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
import { EmptyState, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/social/avatar";
import { useMe } from "@/components/app/me";
import { getJson, requestJson } from "@/lib/api";
import { formatRelative } from "@/lib/utils";
import { RoomCard } from "./room-card";
import { SafetyMenu } from "./safety-menu";
import type { RequestItem, SentRequest } from "./types";

export function Requests() {
  const toast = useToast();
  const me = useMe();
  const [tab, setTab] = useState<"received" | "sent">("received");
  const [data, setData] = useState<{ received: RequestItem[]; sent: SentRequest[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ userId: string; kind: "like" | "pass" | "withdraw" } | null>(null);
  const [matched, setMatched] = useState<{ name: string; conversationId: string | null } | null>(null);
  const [tick, setTick] = useState(0);
  const region = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ received: RequestItem[]; sent: SentRequest[] }>("/api/room/requests", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (!r.ok) return setError(r.error.message);
      setData({ received: r.received, sent: r.sent });
      setError(null);
      // Seeing the requests clears "wants to connect" notifications.
      requestJson("POST", "/api/notifications/read", { kinds: ["room_like"] }).then(() => me.refresh());
    });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  // The button just pressed went with its row, so keep focus on the list.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    region.current?.focus({ preventScroll: true });
  }, [data]);

  function drop(userId: string, list: "received" | "sent") {
    moved.current = true;
    setData((d) => {
      if (!d) return d;
      return list === "received"
        ? { ...d, received: d.received.filter((x) => x.card.userId !== userId) }
        : { ...d, sent: d.sent.filter((x) => x.userId !== userId) };
    });
  }

  async function respond(item: RequestItem, kind: "like" | "pass") {
    const { userId, displayName } = item.card;
    setBusy({ userId, kind });
    const r = await requestJson<{ matched: boolean; conversationId: string | null }>("POST", "/api/room/like", { userId, kind });
    setBusy(null);
    if (!r.ok) {
      toast(r.error.message, "error");
      if (r.error.code === "not_found") drop(userId, "received");
      return;
    }
    drop(userId, "received");
    if (kind === "pass") return toast("Declined — they won’t be notified.");
    if (r.matched) {
      setMatched({ name: displayName, conversationId: r.conversationId });
      // The banner is at the top of the list, which may be scrolled away.
      toast(`You and ${displayName} matched`);
    } else {
      // They withdrew in the meantime, so this is now a like of yours.
      toast(`You liked ${displayName}`);
      setTick((n) => n + 1);
    }
  }

  async function withdraw(s: SentRequest) {
    setBusy({ userId: s.userId, kind: "withdraw" });
    const r = await requestJson("DELETE", "/api/room/like", { userId: s.userId, what: "like" });
    setBusy(null);
    if (!r.ok) {
      toast(r.error.message, "error");
      if (r.error.code === "conflict") drop(s.userId, "sent");
      return;
    }
    drop(s.userId, "sent");
    toast("Request withdrawn");
  }

  const isBusy = (userId: string, kind: "like" | "pass" | "withdraw") => busy?.userId === userId && busy.kind === kind;

  if (!data) {
    if (!error) return <Skeleton className="h-80 rounded-3xl" />;
    return (
      <LoadError
        title="Couldn’t load your requests"
        message={error}
        onRetry={() => {
          setError(null);
          setTick((n) => n + 1);
        }}
      />
    );
  }

  return (
    <div ref={region} tabIndex={-1} role="group" aria-label="Requests" className="space-y-5">
      <Segmented
        value={tab}
        onChange={setTab}
        ariaLabel="Show requests"
        options={[
          { value: "received", label: `Received (${data.received.length})` },
          { value: "sent", label: `Sent (${data.sent.length})` },
        ]}
      />

      {matched ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-accent/60 px-4 py-3 text-[14px] text-ink">
          You and {matched.name} matched.
          {matched.conversationId ? (
            <LinkButton href={`/app/messages/${matched.conversationId}`} size="sm" leading={<MessageCircle className="size-4" />}>
              Say hello
            </LinkButton>
          ) : null}
        </div>
      ) : null}

      {tab === "received" ? (
        data.received.length ? (
          <div className="space-y-5">
            {data.received.map((item) => (
              <div key={item.card.userId} className="space-y-2">
                {item.note ? (
                  <div className="rounded-2xl border border-line bg-cream/60 px-4 py-3 text-[14px] text-ink-soft">
                    <span className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Their note · {formatRelative(item.createdAt)}</span>
                    <p className="mt-1 break-words">“{item.note}”</p>
                  </div>
                ) : null}
                <RoomCard
                  card={item.card}
                  topRight={<SafetyMenu userId={item.card.userId} name={item.card.displayName} targetType="room_profile" onBlocked={() => drop(item.card.userId, "received")} />}
                  actions={
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => respond(item, "pass")} loading={isBusy(item.card.userId, "pass")} disabled={busy !== null} leading={<X className="size-4" />}>
                        Decline<span className="sr-only"> {item.card.displayName}</span>
                      </Button>
                      <Button onClick={() => respond(item, "like")} loading={isBusy(item.card.userId, "like")} disabled={busy !== null} leading={<Check className="size-4" />}>
                        Accept<span className="sr-only"> {item.card.displayName}</span>
                      </Button>
                    </div>
                  }
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-line bg-surface">
            <EmptyState icon={<Inbox className="size-5" />} title="No requests yet" description="When someone likes your Room profile, they’ll show up here for you to accept or decline." />
          </div>
        )
      ) : data.sent.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface">
          {data.sent.map((s) => (
            <li key={s.userId} className="flex items-center gap-3 px-4 py-3.5">
              <Avatar src={s.photoUrl} name={s.displayName} size={44} />
              <div className="min-w-0 flex-1">
                <p className="break-words text-[14px] font-medium text-ink">{s.displayName}</p>
                <p className="break-words text-[12.5px] text-muted">{s.note ? `“${s.note}”` : "Liked"} · {formatRelative(s.createdAt)}</p>
              </div>
              <Button variant="ghost" size="sm" loading={isBusy(s.userId, "withdraw")} disabled={busy !== null} onClick={() => withdraw(s)}>
                Withdraw<span className="sr-only"> request to {s.displayName}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState icon={<Send className="size-5" />} title="No pending requests" description="People you like appear here until they respond. We never tell you if someone passed." />
        </div>
      )}
    </div>
  );
}
