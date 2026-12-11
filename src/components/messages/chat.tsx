"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ExternalLink, FolderHeart, Flag, Lock, Paperclip, SendHorizonal, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/social/avatar";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { useMe } from "@/components/app/me";
import { CompatibilityBlock } from "@/components/room/room-card";
import { SafetyMenu } from "@/components/room/safety-menu";
import { SignInCard } from "@/components/room/room-shell";
import type { AttachmentView, ChatMessage, ConversationView, Shareables } from "@/components/room/types";
import { getJson, postJson, requestJson } from "@/lib/api";
import { cn } from "@/lib/utils";

type Pending = { type: "collection" | "reel"; id: string; label: string };

export function Chat() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const [conv, setConv] = useState<ConversationView | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState(true);
  const [loadError, setLoadError] = useState<{ code: string; message: string } | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState<Pending | null>(null);
  const [picker, setPicker] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const cursor = useRef<string | null>(null);
  const refreshMe = useRef(me.refresh);
  useEffect(() => {
    refreshMe.current = me.refresh;
  }, [me.refresh]);

  const merge = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
      cursor.current = next[next.length - 1]?.createdAt ?? cursor.current;
      return next;
    });
  }, []);

  // Initial load
  useEffect(() => {
    getJson<{ open: boolean; conversation: ConversationView; messages: ChatMessage[] }>(`/api/messages/${id}`).then((r) => {
      if (!r.ok) return setLoadError(r.error);
      setConv(r.conversation);
      setOpen(r.open);
      setMessages(r.messages);
      cursor.current = r.messages[r.messages.length - 1]?.createdAt ?? new Date(0).toISOString();
      refreshMe.current();
    });
  }, [id]);

  // Poll for new messages while visible
  useEffect(() => {
    if (!conv || !open) return;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible" || !cursor.current) return;
      const r = await getJson<{ open: boolean; messages: ChatMessage[] }>(`/api/messages/${id}?after=${encodeURIComponent(cursor.current)}`);
      if (!r.ok) return;
      if (!r.open) setOpen(false);
      if (r.messages.length) {
        merge(r.messages);
        refreshMe.current();
      }
    }, 4000);
    return () => clearInterval(t);
  }, [conv, open, id, merge]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(e?: FormEvent, starter?: string) {
    e?.preventDefault();
    const body = (starter ?? text).trim();
    if ((!body && !attachment) || sending) return;
    setSending(true);
    const r = await postJson<{ message: ChatMessage }>(`/api/messages/${id}`, {
      body,
      attachment: attachment ? { type: attachment.type, id: attachment.id } : null,
    });
    setSending(false);
    if (!r.ok) {
      toast(r.error.message, "error");
      if (r.error.code === "forbidden") setOpen(false);
      return;
    }
    merge([r.message]);
    if (!starter) setText("");
    setAttachment(null);
  }

  if (loadError) {
    if (loadError.code === "unauthorized") return <SignInCard next={`/app/messages/${id}`} />;
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-7 text-center">
        <p className="text-[14px] text-ink-soft">{loadError.code === "not_found" ? "This conversation doesn’t exist or isn’t yours." : loadError.message}</p>
        <Link href="/app/messages" className="mt-4 inline-block text-[13.5px] font-medium text-primary underline-offset-4 hover:underline">
          Back to messages
        </Link>
      </div>
    );
  }
  if (!conv) return <Skeleton className="h-[70dvh] rounded-3xl" />;

  return (
    <div className="mx-auto flex h-[calc(100dvh-170px)] max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft md:h-[calc(100dvh-120px)]">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-4">
        <Link href="/app/messages" className="grid size-9 place-items-center rounded-full text-muted hover:bg-cream hover:text-ink" aria-label="Back to messages">
          <ArrowLeft className="size-4" />
        </Link>
        <Avatar src={conv.other.photoUrl} name={conv.other.displayName} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium text-ink">{conv.other.displayName}</p>
          <p className="truncate text-[12px] text-muted">
            {open ? [conv.other.age ? `${conv.other.age}` : null, conv.other.city].filter(Boolean).join(" · ") || "Matched in The Room" : "Conversation closed"}
          </p>
        </div>
        {open ? (
          <>
            <button type="button" onClick={() => setShowWhy(true)} className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12.5px] text-ink-soft hover:bg-cream sm:inline-flex">
              <Sparkles className="size-3.5 text-sage" /> {conv.compatibility.score}% in common
            </button>
            <SafetyMenu
              userId={conv.other.userId}
              name={conv.other.displayName}
              targetType="room_profile"
              variant="plain"
              onBlocked={() => router.push("/app/messages")}
            />
          </>
        ) : null}
      </header>

      {/* Messages */}
      <div className="thin-scroll flex-1 space-y-2 overflow-y-auto bg-canvas/50 px-3 py-4 sm:px-5">
        {!messages.length && open ? (
          <div className="mx-auto max-w-md py-6 text-center">
            <p className="font-display text-[24px] leading-tight text-ink">You matched with {conv.other.displayName}</p>
            <p className="mt-1.5 text-[13.5px] text-muted">Not sure how to start? Try one of these:</p>
            <div className="mt-4 flex flex-col gap-2">
              {conv.starters.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setText(s)}
                  className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-left text-[13.5px] text-ink-soft transition hover:border-sage hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} otherId={conv.other.userId} otherName={conv.other.displayName} canReport={open} />
        ))}
        {!open ? (
          <div className="mx-auto mt-4 flex max-w-sm items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px] text-muted">
            <Lock className="size-4 shrink-0" /> This conversation is closed. Messages can no longer be sent.
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      {open ? (
        <form onSubmit={send} className="border-t border-line bg-surface p-2.5 sm:p-3">
          {attachment ? (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-[12.5px] text-ink-soft">
              <Paperclip className="size-3.5" />
              <span className="truncate">{attachment.label}</span>
              <button type="button" className="ml-auto" aria-label="Remove attachment" onClick={() => setAttachment(null)}>
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="grid size-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-cream hover:text-ink"
              aria-label="Share a public collection or save"
              title="Share a public collection or save"
            >
              <Paperclip className="size-[18px]" />
            </button>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Write a message…"
              className="max-h-40 min-h-10 flex-1 resize-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] outline-none focus:border-sage"
            />
            <Button type="submit" size="icon" loading={sending} disabled={!text.trim() && !attachment} aria-label="Send">
              {!sending ? <SendHorizonal className="size-4" /> : null}
            </Button>
          </div>
        </form>
      ) : null}

      <Dialog open={showWhy} onClose={() => setShowWhy(false)} title="What you have in common">
        <CompatibilityBlock score={conv.compatibility.score} reasons={conv.compatibility.reasons} />
      </Dialog>
      <SharePicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(p) => {
          setAttachment(p);
          setPicker(false);
        }}
      />
    </div>
  );
}

function Bubble({ m, otherId, otherName, canReport }: { m: ChatMessage; otherId: string; otherName: string; canReport: boolean }) {
  const [report, setReport] = useState(false);
  return (
    <div className={cn("group flex", m.fromMe ? "justify-end" : "justify-start")}>
      <div className={cn("flex max-w-[82%] flex-col gap-1.5", m.fromMe ? "items-end" : "items-start")}>
        {m.body ? (
          <div
            className={cn(
              "whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed",
              m.fromMe ? "rounded-br-md bg-primary text-[#fbfaf5]" : "rounded-bl-md border border-line bg-surface text-ink",
            )}
          >
            {m.body}
          </div>
        ) : null}
        {m.attachment ? <AttachmentCard a={m.attachment} /> : null}
        <div className="flex items-center gap-2 px-1 text-[11px] text-faint">
          {new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          {m.fromMe && m.readAt ? <span>· Seen</span> : null}
          {!m.fromMe && canReport ? (
            <button type="button" onClick={() => setReport(true)} className="opacity-0 transition hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label="Report message">
              <Flag className="size-3" />
            </button>
          ) : null}
        </div>
        {report ? <MessageReport messageId={m.id} userId={otherId} name={otherName} onClose={() => setReport(false)} /> : null}
      </div>
    </div>
  );
}

function MessageReport({ messageId, userId, name, onClose }: { messageId: string; userId: string; name: string; onClose: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const reasons = [
    ["harassment", "Harassment"],
    ["inappropriate", "Inappropriate"],
    ["spam", "Spam or scam"],
    ["other", "Something else"],
  ] as const;
  return (
    <Dialog open onClose={onClose} title="Report this message" description={`Our moderators will see this message from ${name}. They won’t be told who reported it.`}>
      <div className="grid gap-2 sm:grid-cols-2">
        {reasons.map(([value, label]) => (
          <Button
            key={value}
            variant="secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await requestJson("POST", "/api/safety/report", { targetUserId: userId, targetType: "message", targetId: messageId, reason: value });
              setBusy(false);
              if (r.ok) {
                toast("Thanks — reported to our moderators.");
                onClose();
              } else toast(r.error.message, "error");
            }}
          >
            {label}
          </Button>
        ))}
      </div>
    </Dialog>
  );
}

function AttachmentCard({ a }: { a: AttachmentView }) {
  if (!a.available) {
    return <div className="rounded-2xl border border-dashed border-line px-3.5 py-2.5 text-[12.5px] text-muted">This shared {a.type === "reel" ? "save" : "collection"} is no longer public.</div>;
  }
  if (a.type === "reel") {
    const r = a.reel;
    return (
      <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex w-64 overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-soft">
        <div className="relative w-20 shrink-0 bg-cream">
          <ReelThumb reel={r} />
        </div>
        <div className="min-w-0 flex-1 p-2.5">
          <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">{r.title ?? "Saved post"}</p>
          <p className="mt-1 flex items-center gap-1 truncate text-[11.5px] text-muted">
            <PlatformGlyph platform={r.platform} className="size-3" />
            {r.creatorName ?? (r.platform === "youtube" ? "YouTube" : "Instagram")}
            <ExternalLink className="ml-auto size-3" />
          </p>
        </div>
      </a>
    );
  }
  return (
    <Link href={a.href} className="flex w-64 items-center gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-2.5 shadow-soft hover:border-sage">
      <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-accent">
        {a.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.coverUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        ) : (
          <FolderHeart className="m-4 size-6 text-primary" />
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13.5px] font-medium text-ink">{a.name}</p>
        <p className="truncate text-[11.5px] text-muted">
          {a.itemCount} saves · by {a.ownerName}
        </p>
      </div>
    </Link>
  );
}

function SharePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: Pending) => void }) {
  const [data, setData] = useState<Shareables | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open || data) return;
    getJson<Shareables>("/api/messages/shareables").then((r) => {
      if (r.ok) setData({ collections: r.collections, reels: r.reels });
      else setError(r.error.message);
    });
  }, [open, data]);
  return (
    <Dialog open={open} onClose={onClose} title="Share something" description="Only your public collections and the saves in them can be shared." size="lg">
      {error ? <p className="text-[13.5px] text-danger">{error}</p> : null}
      {!data && !error ? <Skeleton className="h-40 rounded-2xl" /> : null}
      {data ? (
        data.collections.length || data.reels.length ? (
          <div className="space-y-5">
            {data.collections.length ? (
              <div>
                <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Collections</p>
                <div className="flex flex-wrap gap-2">
                  {data.collections.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onPick({ type: "collection", id: c.id, label: `Collection: ${c.name}` })}
                      className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] hover:border-sage hover:bg-cream"
                    >
                      <FolderHeart className="size-3.5 text-primary" />
                      {c.name}
                      <span className="text-faint">{c.itemCount}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {data.reels.length ? (
              <div>
                <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Saves</p>
                <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
                  {data.reels.map((r) => (
                    <button
                      key={r.bookmarkId}
                      type="button"
                      title={r.title ?? undefined}
                      onClick={() => onPick({ type: "reel", id: r.bookmarkId, label: r.title ?? "Saved post" })}
                      className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-cream ring-primary hover:ring-2"
                    >
                      <ReelThumb reel={r} />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13.5px] text-muted">
            You don’t have any public collections yet. Make one public in <Link href="/app/collections" className="underline">Collections</Link> to share it here.
          </p>
        )
      ) : null}
    </Dialog>
  );
}
