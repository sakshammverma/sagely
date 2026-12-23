"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ExternalLink, FolderHeart, Flag, Lock, Paperclip, SendHorizonal, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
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

const MAX_LENGTH = 2000;
/** Still counts as reading the latest message when this close to the end. */
const NEAR_BOTTOM_PX = 80;

/** Add messages we don’t have yet, in time order: a reply can arrive after a later message of our own. */
function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]) {
  const seen = new Set(prev.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  if (!fresh.length) return prev;
  return [...prev, ...fresh].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function Chat() {
  const { id } = useParams<{ id: string }>();
  // Keyed so another conversation never inherits this one’s messages or draft.
  return <Conversation key={id} id={id} />;
}

function Conversation({ id }: { id: string }) {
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
  const [reporting, setReporting] = useState<string | null>(null);
  const [hasNew, setHasNew] = useState(false);
  const [offline, setOffline] = useState(false);
  const [tick, setTick] = useState(0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nearBottom = useRef(true);
  /** Newest message the server has given us. Sending must not move it, or a reply sent just before would be skipped. */
  const cursor = useRef<string | null>(null);
  const refreshMe = useRef(me.refresh);
  useEffect(() => {
    refreshMe.current = me.refresh;
  }, [me.refresh]);

  // Initial load
  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ open: boolean; conversation: ConversationView; messages: ChatMessage[] }>(`/api/messages/${id}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (!r.ok) return setLoadError(r.error);
      setLoadError(null);
      setConv(r.conversation);
      setOpen(r.open);
      setMessages(r.messages);
      cursor.current = r.messages[r.messages.length - 1]?.createdAt ?? new Date(0).toISOString();
      refreshMe.current();
    });
    return () => ctrl.abort();
  }, [id, tick]);

  // Poll for new messages while visible
  useEffect(() => {
    if (!conv || !open) return;
    const ctrl = new AbortController();
    let busy = false;
    let failures = 0;
    const t = setInterval(async () => {
      if (busy || document.visibilityState !== "visible" || !cursor.current) return;
      busy = true;
      const r = await getJson<{ open: boolean; messages: ChatMessage[] }>(
        `/api/messages/${id}?after=${encodeURIComponent(cursor.current)}`,
        ctrl.signal,
      );
      busy = false;
      if (ctrl.signal.aborted) return;
      failures = r.ok ? 0 : failures + 1;
      setOffline(failures > 1);
      if (!r.ok) return;
      if (!r.open) setOpen(false);
      if (r.messages.length) {
        cursor.current = r.messages[r.messages.length - 1].createdAt;
        if (!nearBottom.current && r.messages.some((m) => !m.fromMe)) setHasNew(true);
        setMessages((prev) => mergeMessages(prev, r.messages));
        refreshMe.current();
      }
    }, 4000);
    return () => {
      ctrl.abort();
      clearInterval(t);
    };
  }, [conv, open, id]);

  // Keep the latest message in view as the thread grows or the box shrinks, unless the reader has scrolled up.
  const loaded = Boolean(conv);
  useEffect(() => {
    const box = scrollerRef.current;
    const thread = threadRef.current;
    if (!loaded || !box || !thread) return;
    const ro = new ResizeObserver(() => {
      if (nearBottom.current) box.scrollTop = box.scrollHeight;
    });
    ro.observe(box);
    ro.observe(thread);
    return () => ro.disconnect();
  }, [loaded]);

  // Grow the composer with its text (its max height caps it).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [text, loaded]);

  function onScroll() {
    const box = scrollerRef.current;
    if (!box) return;
    nearBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom.current) setHasNew(false);
  }

  function jumpToLatest() {
    const box = scrollerRef.current;
    if (!box) return;
    nearBottom.current = true;
    box.scrollTop = box.scrollHeight;
    setHasNew(false);
    box.focus({ preventScroll: true });
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const sentText = text;
    const body = sentText.trim();
    if ((!body && !attachment) || sending) return;
    setSending(true);
    // The Send button is disabled while busy, which would drop focus.
    inputRef.current?.focus();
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
    nearBottom.current = true;
    setHasNew(false);
    setMessages((prev) => mergeMessages(prev, [r.message]));
    // Keep anything typed or attached while this was sending.
    setText((cur) => (cur.startsWith(sentText) ? cur.slice(sentText.length).trimStart() : cur));
    setAttachment((cur) => (cur === attachment ? null : cur));
    // Already at the end, the thread’s growth scrolls it; if not, go there now.
    const box = scrollerRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }

  function insertStarter(starter: string) {
    setText((cur) => (!cur.trim() || conv?.starters.includes(cur) ? starter : `${cur.trimEnd()} ${starter}`.slice(0, MAX_LENGTH)));
    inputRef.current?.focus();
  }

  if (loadError) {
    if (loadError.code === "unauthorized") return <SignInCard next={`/app/messages/${id}`} />;
    const final = loadError.code === "not_found" || loadError.code === "forbidden";
    return (
      <div className="mx-auto max-w-lg text-center">
        <h1 className="sr-only">Conversation</h1>
        {final ? (
          <p className="rounded-3xl border border-line bg-surface p-7 text-[14px] text-ink-soft">
            {loadError.code === "not_found" ? "This conversation doesn’t exist or isn’t yours." : loadError.message}
          </p>
        ) : (
          <LoadError
            className="text-left"
            title="Couldn’t load this conversation"
            message={loadError.message}
            onRetry={() => {
              setLoadError(null);
              setTick((n) => n + 1);
            }}
          />
        )}
        <Link href="/app/messages" className="mt-4 inline-block py-1 text-[13.5px] font-medium text-primary underline-offset-4 hover:underline">
          Back to messages
        </Link>
      </div>
    );
  }
  if (!conv) return <Skeleton className="h-[70dvh] rounded-3xl" />;

  return (
    <div className="mx-auto flex h-[calc(100dvh-172px)] min-h-80 max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-soft md:h-[calc(100dvh-128px)] lg:h-[calc(100dvh-120px)]">
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-line px-3 py-2.5 sm:gap-3 sm:px-4">
        <Link href="/app/messages" className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-cream hover:text-ink" aria-label="Back to messages">
          <ArrowLeft className="size-4" />
        </Link>
        <Avatar src={conv.other.photoUrl} name={conv.other.displayName} size={40} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-medium text-ink">{conv.other.displayName}</h1>
          <p className="truncate text-[12px] text-muted">
            {open ? [conv.other.age ? `${conv.other.age}` : null, conv.other.city].filter(Boolean).join(" · ") || "Matched in The Room" : "Conversation closed"}
          </p>
        </div>
        {open ? (
          <>
            <button type="button" onClick={() => setShowWhy(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1.5 text-[12.5px] text-ink-soft hover:bg-cream sm:px-3">
              <Sparkles className="size-3.5 text-sage" aria-hidden />
              <span>
                {conv.compatibility.score}%<span className="sr-only sm:not-sr-only"> in common</span>
              </span>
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
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          role="log"
          aria-label={`Messages with ${conv.other.displayName}`}
          tabIndex={0}
          className="thin-scroll h-full overflow-y-auto bg-canvas/50 focus-visible:outline-offset-[-2px]"
        >
          <div ref={threadRef} className="relative space-y-2 px-3 py-4 sm:px-5">
            {!messages.length && open ? (
              <div className="mx-auto max-w-md py-6 text-center">
                <p className="font-display text-[24px] leading-tight text-ink">You matched with {conv.other.displayName}</p>
                <p className="mt-1.5 text-[13.5px] text-muted">Not sure how to start? Try one of these:</p>
                <div className="mt-4 flex flex-col gap-2">
                  {conv.starters.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => insertStarter(s)}
                      className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-left text-[13.5px] text-ink-soft transition hover:border-sage hover:text-ink"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {messages.map((m, i) => {
              const day = dayLabel(m.createdAt);
              return (
                <Fragment key={m.id}>
                  {i === 0 || dayLabel(messages[i - 1].createdAt) !== day ? (
                    <p className="py-2 text-center text-[11.5px] font-medium text-muted">{day}</p>
                  ) : null}
                  <Bubble m={m} otherName={conv.other.displayName} onReport={open ? () => setReporting(m.id) : undefined} />
                </Fragment>
              );
            })}
            {!open ? (
              <div className="mx-auto mt-4 flex max-w-sm items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px] text-muted">
                <Lock className="size-4 shrink-0" /> This conversation is closed. Messages can no longer be sent.
              </div>
            ) : null}
          </div>
        </div>
        {hasNew ? (
          <button
            type="button"
            onClick={jumpToLatest}
            className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-[12.5px] font-medium text-[#fbfaf5] shadow-lift hover:bg-primary-hover"
          >
            <ArrowDown className="size-3.5" aria-hidden /> New messages
          </button>
        ) : null}
      </div>

      {/* Composer */}
      {open ? (
        <form onSubmit={send} className="border-t border-line bg-surface p-2.5 sm:p-3">
          {offline ? (
            <p role="status" className="mb-2 px-1 text-[12px] text-muted">
              Can’t check for new messages right now. Still trying…
            </p>
          ) : null}
          {attachment ? (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-[12.5px] text-ink-soft">
              <Paperclip className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate">{attachment.label}</span>
              <button
                type="button"
                className="-my-1.5 -mr-1.5 ml-auto grid size-8 shrink-0 place-items-center rounded-full hover:text-ink"
                aria-label="Remove attachment"
                onClick={() => {
                  setAttachment(null);
                  inputRef.current?.focus();
                }}
              >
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
              ref={inputRef}
              aria-label={`Message ${conv.other.displayName}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // keyCode 229: Safari ends composition before this keydown, so isComposing is already false.
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={MAX_LENGTH}
              placeholder="Write a message…"
              className="max-h-40 min-h-10 min-w-0 flex-1 resize-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] outline-none focus:border-sage"
            />
            <Button type="submit" size="icon" loading={sending} disabled={!text.trim() && !attachment} aria-label="Send message">
              {!sending ? <SendHorizonal className="size-4" /> : null}
            </Button>
          </div>
          {text.length > MAX_LENGTH - 200 ? (
            <p className="mt-1.5 px-1 text-right text-[11.5px] tabular-nums text-muted">
              {text.length} / {MAX_LENGTH} characters
            </p>
          ) : null}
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
      <MessageReport
        messageId={reporting}
        userId={conv.other.userId}
        name={conv.other.displayName}
        onClose={() => setReporting(null)}
        onSent={(sent) => setReporting((cur) => (cur === sent ? null : cur))}
      />
    </div>
  );
}

function Bubble({ m, otherName, onReport }: { m: ChatMessage; otherName: string; onReport?: () => void }) {
  return (
    <div className={cn("group flex", m.fromMe ? "justify-end" : "justify-start")}>
      <div className={cn("flex max-w-[82%] flex-col gap-1.5", m.fromMe ? "items-end" : "items-start")}>
        <span className="sr-only">{m.fromMe ? "You" : otherName}:</span>
        {m.body ? (
          <div
            className={cn(
              "max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed",
              m.fromMe ? "rounded-br-md bg-primary text-[#fbfaf5]" : "rounded-bl-md border border-line bg-surface text-ink",
            )}
          >
            {m.body}
          </div>
        ) : null}
        {m.attachment ? <AttachmentCard a={m.attachment} /> : null}
        <div className="flex items-center gap-2 px-1 text-[11px] text-faint">
          <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
          {m.fromMe && m.readAt ? <span>· Seen</span> : null}
          {!m.fromMe && onReport ? (
            <button
              type="button"
              onClick={onReport}
              className="-my-2 -ml-1.5 grid size-8 place-items-center opacity-0 transition hover:text-danger focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              aria-label="Report message"
            >
              <Flag className="size-3" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MessageReport({
  messageId,
  userId,
  name,
  onClose,
  onSent,
}: {
  messageId: string | null;
  userId: string;
  name: string;
  onClose: () => void;
  onSent: (messageId: string) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const reasons = [
    ["harassment", "Harassment"],
    ["inappropriate", "Inappropriate"],
    ["spam", "Spam or scam"],
    ["other", "Something else"],
  ] as const;
  return (
    <Dialog open={Boolean(messageId)} onClose={onClose} title="Report this message" description={`Our moderators will see this message from ${name}. They won’t be told who reported it.`}>
      <div className="grid gap-2 sm:grid-cols-2">
        {reasons.map(([value, label]) => (
          <Button
            key={value}
            variant="secondary"
            loading={busy === value}
            disabled={Boolean(busy)}
            onClick={async () => {
              if (!messageId) return;
              setBusy(value);
              const r = await requestJson("POST", "/api/safety/report", { targetUserId: userId, targetType: "message", targetId: messageId, reason: value });
              setBusy(null);
              if (r.ok) {
                toast("Thanks — reported to our moderators.");
                onSent(messageId);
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
    return <div className="max-w-full rounded-2xl border border-dashed border-line px-3.5 py-2.5 text-[12.5px] text-muted">This shared {a.type === "reel" ? "save" : "collection"} is no longer public.</div>;
  }
  if (a.type === "reel") {
    const r = a.reel;
    return (
      <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex min-h-20 w-64 max-w-full overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-soft">
        <div className="relative w-20 shrink-0 bg-cream">
          <div className="absolute inset-0 grid place-items-center">
            {r.thumbnailUrl ? <ReelThumb reel={r} /> : <PlatformGlyph platform={r.platform} className="size-6" />}
          </div>
        </div>
        <div className="min-w-0 flex-1 p-2.5">
          <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">{r.title ?? "Saved post"}</p>
          <p className="mt-1 flex items-center gap-1 text-[11.5px] text-muted">
            <PlatformGlyph platform={r.platform} className="size-3" />
            <span className="min-w-0 truncate">{r.creatorName ?? (r.platform === "youtube" ? "YouTube" : "Instagram")}</span>
            <ExternalLink className="ml-auto size-3 shrink-0" />
          </p>
        </div>
      </a>
    );
  }
  return (
    <Link href={a.href} className="flex w-64 max-w-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-2.5 shadow-soft hover:border-sage">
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
          {a.itemCount} {a.itemCount === 1 ? "save" : "saves"} · by {a.ownerName}
        </p>
      </div>
    </Link>
  );
}

function SharePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: Pending) => void }) {
  const [data, setData] = useState<Shareables | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  // Reload on every open: collections can be published or hidden in the meantime.
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    getJson<Shareables>("/api/messages/shareables", ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setData({ collections: r.collections, reels: r.reels });
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [open, tick]);
  return (
    <Dialog open={open} onClose={onClose} title="Share something" description="Only your public collections and the saves in them can be shared." size="lg">
      {error && !data ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError(null);
            setTick((n) => n + 1);
          }}
        />
      ) : null}
      {!data && !error ? <Skeleton className="h-40 rounded-2xl" /> : null}
      {data ? (
        data.collections.length || data.reels.length ? (
          <div className="space-y-5">
            {data.collections.length ? (
              <div>
                <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Collections</h3>
                <div className="flex flex-wrap gap-2">
                  {data.collections.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onPick({ type: "collection", id: c.id, label: `Collection: ${c.name}` })}
                      className="inline-flex max-w-full items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] hover:border-sage hover:bg-cream"
                    >
                      <FolderHeart className="size-3.5 shrink-0 text-primary" />
                      <span className="min-w-0 truncate">{c.name}</span>
                      <span className="text-faint">
                        {c.itemCount}
                        <span className="sr-only"> {c.itemCount === 1 ? "save" : "saves"}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {data.reels.length ? (
              <div>
                <h3 className="mb-2 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Saves</h3>
                <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto p-0.5 sm:grid-cols-5">
                  {data.reels.map((r) => (
                    <button
                      key={r.bookmarkId}
                      type="button"
                      title={r.title ?? undefined}
                      onClick={() => onPick({ type: "reel", id: r.bookmarkId, label: r.title ?? "Saved post" })}
                      className="group flex min-w-0 flex-col gap-1.5 text-left"
                    >
                      <span className="relative grid aspect-[4/5] w-full place-items-center overflow-hidden rounded-xl bg-cream ring-primary group-hover:ring-2">
                        {r.thumbnailUrl ? <ReelThumb reel={r} /> : <PlatformGlyph platform={r.platform} className="size-7" />}
                      </span>
                      <span className="line-clamp-2 break-words text-[12px] leading-snug text-ink-soft">{r.title ?? "Saved post"}</span>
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
