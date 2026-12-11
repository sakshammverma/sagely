"use client";

import { useEffect, useState } from "react";
import { Check, Inbox, MessageCircle, Send, X } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/interactive";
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
  const [busy, setBusy] = useState<string | null>(null);
  const [matched, setMatched] = useState<{ name: string; conversationId: string | null } | null>(null);

  useEffect(() => {
    getJson<{ received: RequestItem[]; sent: SentRequest[] }>("/api/room/requests").then((r) => {
      if (r.ok) setData({ received: r.received, sent: r.sent });
      else setError(r.error.message);
    });
    // Opening requests clears "wants to connect" notifications.
    requestJson("POST", "/api/notifications/read", { kinds: ["room_like"] }).then(() => me.refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drop(userId: string, list: "received" | "sent") {
    setData((d) => {
      if (!d) return d;
      return list === "received"
        ? { ...d, received: d.received.filter((x) => x.card.userId !== userId) }
        : { ...d, sent: d.sent.filter((x) => x.userId !== userId) };
    });
  }

  async function respond(item: RequestItem, kind: "like" | "pass") {
    setBusy(item.card.userId);
    const r = await requestJson<{ matched: boolean; conversationId: string | null }>("POST", "/api/room/like", { userId: item.card.userId, kind });
    setBusy(null);
    if (!r.ok) return toast(r.error.message, "error");
    drop(item.card.userId, "received");
    if (r.matched) setMatched({ name: item.card.displayName, conversationId: r.conversationId });
    else toast("Declined — they won’t be notified.");
  }

  async function withdraw(s: SentRequest) {
    setBusy(s.userId);
    const r = await requestJson("DELETE", "/api/room/like", { userId: s.userId, what: "like" });
    setBusy(null);
    if (!r.ok) return toast(r.error.message, "error");
    drop(s.userId, "sent");
    toast("Request withdrawn");
  }

  if (error) return <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">{error}</p>;
  if (!data) return <Skeleton className="h-80 rounded-3xl" />;

  return (
    <div className="space-y-5">
      <Segmented
        value={tab}
        onChange={setTab}
        ariaLabel="Requests"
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
                    <p className="mt-1">“{item.note}”</p>
                  </div>
                ) : null}
                <RoomCard
                  card={item.card}
                  topRight={<SafetyMenu userId={item.card.userId} name={item.card.displayName} targetType="room_profile" onBlocked={() => drop(item.card.userId, "received")} />}
                  actions={
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => respond(item, "pass")} disabled={busy === item.card.userId} leading={<X className="size-4" />}>
                        Decline
                      </Button>
                      <Button onClick={() => respond(item, "like")} loading={busy === item.card.userId} leading={<Check className="size-4" />}>
                        Accept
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
                <p className="text-[14px] font-medium text-ink">{s.displayName}</p>
                <p className="truncate text-[12.5px] text-muted">{s.note ? `“${s.note}”` : "Liked"} · {formatRelative(s.createdAt)}</p>
              </div>
              <Button variant="ghost" size="sm" loading={busy === s.userId} onClick={() => withdraw(s)}>
                Withdraw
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
