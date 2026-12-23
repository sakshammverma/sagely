"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Heart, MessageCircle, RotateCcw, Send, X } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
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
  const [busy, setBusy] = useState<"like" | "note" | "pass" | "undo" | null>(null);
  const [lastPass, setLastPass] = useState<Card | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [match, setMatch] = useState<Match | null>(null);
  const [tick, setTick] = useState(0);
  const region = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const noteId = useId();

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

  // The buttons just pressed left with the last card, so take focus (and the scroll position) to the next one.
  useEffect(() => {
    const el = region.current;
    if (!moved.current || !cards || !el || match) return;
    moved.current = false;
    el.focus({ preventScroll: true });
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  }, [cards, match]);

  function drop(userId: string) {
    const rest = (cards ?? []).filter((c) => c.userId !== userId);
    moved.current = true;
    setNoteOpen(false);
    setNote("");
    setError(null);
    // Null shows the loading state while the next batch is fetched.
    setCards(rest.length ? rest : null);
    if (!rest.length) setTick((n) => n + 1);
  }

  async function act(kind: "like" | "pass", withNote?: string) {
    if (!current || busy) return;
    setBusy(withNote ? "note" : kind);
    const r = await requestJson<{ matched: boolean; conversationId: string | null }>("POST", "/api/room/like", {
      userId: current.userId,
      kind,
      note: withNote || undefined,
    });
    setBusy(null);
    if (!r.ok) {
      toast(r.error.message, "error");
      if (r.error.code === "not_found") drop(current.userId);
      return;
    }
    if (kind === "pass") setLastPass(current);
    else setLastPass(null);
    if (r.matched) setMatch({ name: current.displayName, conversationId: r.conversationId });
    else if (kind === "like") toast(withNote ? `Request sent to ${current.displayName}` : `You liked ${current.displayName}`);
    drop(current.userId);
  }

  async function undo() {
    if (!lastPass || busy) return;
    setBusy("undo");
    const r = await requestJson("DELETE", "/api/room/like", { userId: lastPass.userId, what: "pass" });
    setBusy(null);
    if (r.ok) {
      moved.current = true;
      setCards((c) => [lastPass, ...(c ?? []).filter((x) => x.userId !== lastPass.userId)]);
      setLastPass(null);
    } else toast(r.error.message, "error");
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div ref={region} tabIndex={-1} role="group" aria-label={current ? current.displayName : "Discover"} className="scroll-mt-20">
        {!cards ? (
          error ? (
            <LoadError
              title="Couldn’t load people"
              message={error}
              onRetry={() => {
                setError(null);
                setTick((n) => n + 1);
              }}
            />
          ) : (
            <Skeleton className="h-[460px] rounded-3xl" />
          )
        ) : current ? (
          <RoomCard
            key={current.userId}
            card={current}
            className="animate-fade-up"
            topRight={<SafetyMenu userId={current.userId} name={current.displayName} targetType="room_profile" onBlocked={() => drop(current.userId)} />}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="lg" onClick={() => act("pass")} loading={busy === "pass"} disabled={busy !== null} leading={<X className="size-4" />}>
                  Pass
                </Button>
                <Button size="lg" onClick={() => act("like")} loading={busy === "like"} disabled={busy !== null} leading={<Heart className="size-4" />}>
                  Like
                </Button>
                <Button variant="soft" size="lg" onClick={() => setNoteOpen(true)} disabled={busy !== null} leading={<Send className="size-4" />}>
                  Like with a note
                </Button>
                {lastPass ? (
                  <Button variant="ghost" size="sm" onClick={undo} loading={busy === "undo"} disabled={busy !== null} className="ml-auto" leading={<RotateCcw className="size-3.5" />}>
                    Undo pass
                  </Button>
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
                    <Button variant="secondary" onClick={undo} loading={busy === "undo"} leading={<RotateCcw className="size-4" />}>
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
      </div>
      <p className="mt-4 text-center text-[12px] text-faint">
        People you like see it in their requests. You match only when you both like each other.
      </p>

      <Dialog open={noteOpen} onClose={() => setNoteOpen(false)} title={`Send ${current?.displayName ?? ""} a note`} description="Your note is shown with your request. Be kind — notes are limited to 30 a day.">
        <label htmlFor={noteId} className="sr-only">
          Your note
        </label>
        <Textarea id={noteId} rows={3} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} className="py-2.5" placeholder="Saw you’re into film photography too…" />
        <div className="mt-1 text-right text-[11.5px] text-faint">{note.length}/280</div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setNoteOpen(false)}>
            Cancel
          </Button>
          <Button loading={busy === "note"} disabled={busy !== null || !note.trim()} onClick={() => act("like", note.trim())}>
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
            <LinkButton href={`/app/messages/${match.conversationId}`} onClick={() => setMatch(null)} leading={<MessageCircle className="size-4" />}>
              Say hello
            </LinkButton>
          ) : (
            <LinkButton href="/app/room/matches" onClick={() => setMatch(null)}>
              See matches
            </LinkButton>
          )}
        </div>
      </Dialog>
    </div>
  );
}
