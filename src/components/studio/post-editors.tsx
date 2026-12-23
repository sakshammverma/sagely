"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { Globe2, MessageCircle, Plus, Repeat2, ThumbsUp, Trash2, Undo2, X } from "lucide-react";
import type { LinkedInVariant, XVariant } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

const LINKEDIN_LIMIT = 3000;

/** The post exactly as it would be pasted into LinkedIn. */
export function linkedInText(v: LinkedInVariant): string {
  return [v.hook, v.body, v.hashtags.map((h) => `#${h}`).join(" ")].filter((part) => part.trim()).join("\n\n");
}

function fitHeight(el: HTMLTextAreaElement) {
  const { scrollX, scrollY } = window;
  el.style.height = "0px";
  el.style.height = `${el.scrollHeight}px`;
  // Collapsing it for a moment can shorten the page enough to move the scroll position.
  if (window.scrollY !== scrollY) window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
}

/** Textarea that grows with its content — feels like editing the post in place. */
export function AutoTextarea({ className, value, ...props }: ComponentProps<"textarea"> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (ref.current) fitHeight(ref.current);
  }, [value]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The text rewraps when the box gets another width or the web font arrives.
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fitHeight(el);
    });
    ro.observe(el);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) fitHeight(el);
    });
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, []);
  return (
    <textarea
      ref={ref}
      value={value}
      rows={1}
      className={cn(
        "block w-full resize-none overflow-hidden bg-transparent outline-none",
        "rounded-lg transition-colors hover:bg-canvas/60 focus:bg-canvas/70 focus:ring-2 focus:ring-accent",
        className,
      )}
      {...props}
    />
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sage to-primary text-[15px] font-semibold text-surface">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function LinkedInEditor({
  variant,
  onChange,
  authorName,
  image,
  onRemoveImage,
}: {
  variant: LinkedInVariant;
  onChange: (v: LinkedInVariant) => void;
  authorName: string;
  image: string | null;
  onRemoveImage: () => void;
}) {
  const length = linkedInText(variant).length;
  // Kept as typed while focused: rebuilding it from the tags would swallow each space and comma.
  const [tagDraft, setTagDraft] = useState<string | null>(null);
  const hookOver = variant.hook.length > 140;
  return (
    <div className="rounded-2xl border border-line bg-surface shadow-soft">
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <Avatar name={authorName} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-ink">{authorName}</p>
          <p className="flex items-center gap-1 text-[12px] text-muted">
            Draft · <Globe2 className="size-3" />
          </p>
        </div>
      </div>

      <div className="px-2.5 pb-2 pt-3 sm:px-3.5">
        <AutoTextarea
          aria-label="Hook"
          value={variant.hook}
          onChange={(e) => onChange({ ...variant, hook: e.target.value })}
          className="px-1.5 py-1 text-[15px] font-medium leading-[1.55] text-ink"
        />
        <div className="relative my-1.5 flex items-center gap-2 px-1.5" aria-hidden>
          <span className="h-px flex-1 border-t border-dashed border-line-strong" />
          <span className={cn("text-[10.5px] font-medium uppercase tracking-wider", hookOver ? "text-warn" : "text-faint")}>
            {hookOver ? `“…see more” cuts here · hook is ${variant.hook.length} chars` : "…see more"}
          </span>
          <span className="h-px flex-1 border-t border-dashed border-line-strong" />
        </div>
        <AutoTextarea
          aria-label="Post body"
          value={variant.body}
          onChange={(e) => onChange({ ...variant, body: e.target.value })}
          className="px-1.5 py-1 text-[14.5px] leading-[1.6] text-ink-soft"
        />
        <AutoTextarea
          aria-label="Hashtags"
          value={tagDraft ?? variant.hashtags.map((h) => `#${h}`).join(" ")}
          onChange={(e) => {
            setTagDraft(e.target.value);
            onChange({ ...variant, hashtags: e.target.value.split(/[\s,#]+/).filter(Boolean) });
          }}
          onBlur={() => setTagDraft(null)}
          autoComplete="off"
          placeholder="#hashtags"
          className="mt-1 px-1.5 py-1 text-[14px] font-medium text-linkedin placeholder:text-faint"
        />
      </div>

      {image ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="Attached quote card" className="h-auto w-full border-y border-line" />
          <button
            type="button"
            onClick={onRemoveImage}
            aria-label="Remove the attached quote card"
            title="Remove"
            className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-ink/80 text-[#f5f1e8] transition hover:bg-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line px-4 py-2.5 text-[12.5px] text-muted sm:px-5">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5"><ThumbsUp className="size-4" /> Like</span>
          <span className="inline-flex items-center gap-1.5"><MessageCircle className="size-4" /> Comment</span>
          <span className="hidden items-center gap-1.5 sm:inline-flex"><Repeat2 className="size-4" /> Repost</span>
        </div>
        <span className={cn("whitespace-nowrap tabular-nums", length > LINKEDIN_LIMIT && "font-medium text-danger")}>
          {length.toLocaleString()} / {LINKEDIN_LIMIT.toLocaleString()}
          {length > LINKEDIN_LIMIT ? " · too long" : ""}
        </span>
      </div>
    </div>
  );
}

export function XEditor({
  variant,
  onChange,
  authorName,
}: {
  variant: XVariant;
  onChange: (v: XVariant) => void;
  authorName: string;
}) {
  const handle = `@${authorName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) || "you"}`;
  // Rows are added and removed in place, so they need keys that aren't their position.
  const [keys, setKeys] = useState(() => variant.posts.map(() => uid("post")));
  const [removed, setRemoved] = useState<{ index: number; key: string; text: string } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** Runs after React has drawn the change that added or removed the element. */
  const focusLater = (selector: string) =>
    requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(selector)?.focus());

  const add = () => {
    const key = uid("post");
    setKeys([...keys, key]);
    onChange({ ...variant, posts: [...variant.posts, ""] });
    focusLater(`[data-post="${key}"]`);
  };
  const remove = (i: number) => {
    const text = variant.posts[i];
    setRemoved(text.trim() ? { index: i, key: keys[i], text } : null);
    setKeys(keys.filter((_, idx) => idx !== i));
    onChange({ ...variant, posts: variant.posts.filter((_, idx) => idx !== i) });
    focusLater(text.trim() ? "[data-undo]" : "[data-add]");
  };
  const undoRemove = () => {
    if (!removed) return;
    const { index, key, text } = removed;
    setKeys([...keys.slice(0, index), key, ...keys.slice(index)]);
    onChange({ ...variant, posts: [...variant.posts.slice(0, index), text, ...variant.posts.slice(index)] });
    setRemoved(null);
    focusLater(`[data-post="${key}"]`);
  };

  const setPost = (i: number, text: string) =>
    onChange({ ...variant, posts: variant.posts.map((p, idx) => (idx === i ? text : p)) });

  return (
    <div ref={rootRef} className="rounded-2xl border border-line bg-surface shadow-soft">
      {variant.posts.map((post, i) => {
        const over = post.length > 280;
        const last = i === variant.posts.length - 1;
        return (
          <div key={keys[i] ?? i} className={cn("relative flex gap-3 px-4 pt-4 sm:px-5", last ? "pb-3" : "pb-1")}>
            <div className="flex flex-col items-center">
              <Avatar name={authorName} />
              {!last ? <span className="mt-1 w-0.5 flex-1 rounded-full bg-line" /> : null}
            </div>
            <div className="min-w-0 flex-1 pb-3">
              <p className="flex items-center gap-1.5 text-[13.5px]">
                <span className="truncate font-semibold text-ink">{authorName}</span>
                <span className="shrink-0 text-muted">{handle}</span>
              </p>
              <AutoTextarea
                aria-label={`Post ${i + 1}`}
                data-post={keys[i]}
                placeholder="Write the next post…"
                value={post}
                onChange={(e) => setPost(i, e.target.value)}
                className="-ml-1.5 mt-0.5 px-1.5 py-1 text-[14.5px] leading-[1.5] text-ink"
              />
              <div className="mt-1.5 flex items-center justify-between">
                <CharRing count={post.length} />
                <div className="flex items-center gap-1">
                  {over ? <span className="text-[11.5px] font-medium text-danger">{post.length - 280} over</span> : null}
                  {variant.posts.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      className="grid size-8 place-items-center rounded-lg text-faint transition hover:bg-cream hover:text-danger"
                      aria-label={`Remove post ${i + 1}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div role="status">
        {removed ? (
          <p className="flex items-center justify-between gap-3 border-t border-line px-4 py-1.5 text-[12.5px] text-muted sm:px-5">
            Post {removed.index + 1} removed
            <button
              type="button"
              data-undo
              onClick={undoRemove}
              className="inline-flex min-h-8 items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <Undo2 className="size-3.5" /> Undo
            </button>
          </p>
        ) : null}
      </div>
      <button
        type="button"
        data-add
        onClick={add}
        className="flex w-full items-center justify-center gap-1.5 border-t border-line py-2.5 text-[12.5px] font-medium text-muted transition hover:bg-canvas hover:text-ink"
      >
        <Plus className="size-3.5" /> Add to thread
      </button>
    </div>
  );
}

function CharRing({ count }: { count: number }) {
  const pct = Math.min(1, count / 280);
  const r = 8;
  const c = 2 * Math.PI * r;
  const color = count > 280 ? "#a9533d" : count > 250 ? "#a77b29" : "#355b45";
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] tabular-nums text-muted">
      <svg viewBox="0 0 20 20" className="size-5 -rotate-90" aria-hidden>
        <circle cx="10" cy="10" r={r} fill="none" stroke="#e5dfd1" strokeWidth="2" />
        <circle cx="10" cy="10" r={r} fill="none" stroke={color} strokeWidth="2" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" />
      </svg>
      {count}/280
    </span>
  );
}
