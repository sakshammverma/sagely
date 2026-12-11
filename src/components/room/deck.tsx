"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { EmptyState, Skeleton, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson } from "@/lib/api";
import { RoomCard } from "./room-card";
import { SafetyMenu } from "./safety-menu";
import type { RoomCard as Card } from "./types";

type Match = { name: string; conversationId: string | null };

export function Deck() {
  const toast = useToast();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastPass, setLastPass] = useState<Card | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [match, setMatch] = useState<Match | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ cards: Card[] }>("/api/room/deck?limit=10", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setCards(r.cards);
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [tick]);

  const current = cards?.[0] ?? null;
  const advance = useCallback(() => {
    setCards((c) => {
      const rest = c ? c.slice(1) : [];
      if (!rest.length) setTick((n) => n + 1);
      return rest;
    });
  }, []);

  async function act(kind: "like" | "pass", withNote?: string) {
    if (!current) return;
    setBusy(true);
    const r = await requestJson<{ matched: boolean; conversationId: string | null }>("POST", "/api/room/like", {
      userId: current.userId,
      kind,
      note: withNote || undefined,
    });
    setBusy(false);
    if (!r.ok) {
      toast(r.error.message, "error");
      if (r.error.code === "not_found") advance();
      return;
    }
    if (kind === "pass") setLastPass(current);
    else setLastPass(null);
    if (r.matched) setMatch({ name: current.displayName, conversationId: r.conversationId });
    else if (kind === "like") toast(withNote ? `Request sent to ${current.displayName}` : `You liked ${current.displayName}`);
    setNoteOpen(false);
    setNote("");
    advance();
  }

  async function undo() {
    if (!lastPass) return;
    const r = await requestJson("DELETE", "/api/room/like", { userId: lastPass.userId, what: "pass" });
    if (r.ok) {
      setCards((c) => [lastPass, ...(c ?? [])]);
      setLastPass(null);
    } else toast(r.error.message, "error");
  }

  if (error) {
    return <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">{error}</p>;
  }
  if (!cards) return <Skeleton className="h-[460px] rounded-3xl" />;

  return (
    <div className="mx-auto max-w-4xl">
      {current ? (
        <RoomCard
          key={current.userId}
          card={current}
          className="animate-fade-up"
          topRight={<SafetyMenu userId={current.userId} name={current.displayName} targetType="room_profile" onBlocked={advance} />}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="lg" onClick={() => act("pass")} disabled={busy} leading={<X className="size-4" />}>
                Pass
              </Button>
              <Button size="lg" onClick={() => act("like")} loading={busy} leading={<Heart className="size-4" />}>
                Like
              </Button>
              <Button variant="soft" size="lg" onClick={() => setNoteOpen(true)} disabled={busy} leading={<Send className="size-4" />}>
                Like with a note
              </Button>
              {lastPass ? (
                <button type="button" onClick={undo} className="ml-auto inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
                  <RotateCcw className="size-3.5" /> Undo pass
                </button>
              ) : null}
            </div>
          }
        />
      ) : (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState
            icon={<Heart className="size-5" />}
            title="No one new to show right now"
            description="You’ve seen everyone who shares your goals for now. As more people join The Room, they’ll appear here."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {lastPass ? (
                  <Button variant="secondary" onClick={undo} leading={<RotateCcw className="size-4" />}>
                    Undo last pass
                  </Button>
                ) : null}
                <LinkButton href="/app/room/requests" variant="secondary">
                  Check requests
                </LinkButton>
              </div>
            }
          />
        </div>
      )}
      <p className="mt-4 text-center text-[12px] text-faint">
        They’ll only know you liked them if they open their requests. You match only when you both like each other.
      </p>

      <Dialog open={noteOpen} onClose={() => setNoteOpen(false)} title={`Send ${current?.displayName ?? ""} a note`} description="Your note is shown with your request. Be kind — notes are limited to 30 a day.">
        <Textarea rows={3} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} className="py-2.5" placeholder="Saw you’re into film photography too…" />
        <div className="mt-1 text-right text-[11.5px] text-faint">{note.length}/280</div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setNoteOpen(false)}>
            Cancel
          </Button>
          <Button loading={busy} disabled={!note.trim()} onClick={() => act("like", note.trim())}>
            Send request
          </Button>
        </div>
      </Dialog>

      <Dialog open={Boolean(match)} onClose={() => setMatch(null)} title="It’s mutual" description={match ? `You and ${match.name} both want to connect.` : undefined}>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setMatch(null)}>
            Keep browsing
          </Button>
          {match?.conversationId ? (
            <LinkButton href={`/app/messages/${match.conversationId}`} leading={<MessageCircle className="size-4" />}>
              Say hello
            </LinkButton>
          ) : (
            <Link href="/app/room/matches" className="text-[13px]">
              See matches
            </Link>
          )}
        </div>
      </Dialog>
    </div>
  );
}
