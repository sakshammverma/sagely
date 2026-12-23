"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, Lock, X } from "lucide-react";
import { onRadioKeyDown } from "@/components/ui/interactive";
import { FEED_CATEGORIES, type FeedCategoryKey } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import type { CollectionDTO } from "./types";

/** Looks like a Label, for groups of buttons that a <label> can't point at. */
export function GroupLabel({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="mb-1.5 text-[13px] font-medium text-ink-soft">
      {children}
    </p>
  );
}

/** Appears once a field is close to its limit. */
export function CharsLeft({ value, max }: { value: string; max: number }) {
  const left = max - value.length;
  if (left > max / 10) return null;
  return (
    <p className="mt-1 text-[12px] tabular-nums text-muted">
      {left} character{left === 1 ? "" : "s"} left
    </p>
  );
}

export function CategoryPicker({
  value,
  onChange,
}: {
  value: FeedCategoryKey | null;
  onChange: (v: FeedCategoryKey | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Category" onKeyDown={onRadioKeyDown}>
      {FEED_CATEGORIES.map((c, i) => {
        const active = value === c.key;
        return (
          <button
            key={c.key}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (!value && i === 0) ? 0 : -1}
            onClick={() => onChange(active ? null : c.key)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition",
              active ? "border-transparent text-[#fbfaf5] shadow-soft" : "border-line bg-surface text-ink-soft hover:border-line-strong",
            )}
            // Darkened so the light label stays readable on the paler category colours.
            style={active ? { background: `color-mix(in srgb, ${c.color} 70%, #1f2a22)` } : undefined}
            title={c.label}
          >
            {!active ? <span className="size-1.5 rounded-full" style={{ background: c.color }} /> : null}
            {c.short}
          </button>
        );
      })}
    </div>
  );
}

const MAX_TAGS = 10;

const cleanTag = (raw: string) =>
  raw
    .toLowerCase()
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);

/** Free-text tags; Enter or comma adds. Pass id to pair it with a Label. */
export function TagInput({ value, onChange, id }: { value: string[]; onChange: (v: string[]) => void; id?: string }) {
  const [draft, setDraft] = useState("");
  const [rejected, setRejected] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const full = value.length >= MAX_TAGS;

  /** Adds each entry; `rest` is what stays in the box. */
  function commit(raws: string[], rest = "") {
    const next = [...value];
    let bad = "";
    for (const raw of raws) {
      const t = cleanTag(raw);
      if (!t) bad ||= raw.trim();
      else if (!next.includes(t) && next.length < MAX_TAGS) next.push(t);
    }
    if (next.length !== value.length) onChange(next);
    setRejected(Boolean(bad));
    setDraft(next.length >= MAX_TAGS ? "" : rest || bad);
  }
  return (
    <div>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1.5 focus-within:border-sage focus-within:ring-4 focus-within:ring-accent/70">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[12px] text-ink-soft">
            #{t}
            <button
              type="button"
              aria-label={`Remove tag ${t}`}
              onClick={() => {
                onChange(value.filter((x) => x !== t));
                input.current?.focus();
              }}
              className="-mr-1.5 grid size-6 place-items-center rounded-full text-muted hover:text-ink pointer-coarse:size-8"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          value={draft}
          onChange={(e) => {
            const parts = e.target.value.split(",");
            if (parts.length > 1) commit(parts.slice(0, -1), parts[parts.length - 1]);
            else {
              setDraft(e.target.value);
              setRejected(false);
            }
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              commit([draft]);
            } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => draft && commit([draft])}
          placeholder={full ? `Max ${MAX_TAGS} tags` : value.length ? "Add tag" : "Add tags (Enter to add)"}
          // Not disabled: Backspace must still remove the last tag.
          readOnly={full}
          aria-describedby={rejected ? hintId : undefined}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-[13.5px] text-ink placeholder:text-faint focus:outline-none"
          aria-label={id ? undefined : "Tags"}
        />
      </div>
      {rejected ? (
        <p id={hintId} role="status" className="mt-1 text-[12px] text-warn">
          Tags can use the letters a–z, numbers, - and _.
        </p>
      ) : null}
    </div>
  );
}

export function CollectionPicker({
  collections,
  value,
  onChange,
  labelledBy,
}: {
  /** null while they are loading (or couldn't be loaded). */
  collections: CollectionDTO[] | null;
  value: string[];
  onChange: (v: string[]) => void;
  /** id of the visible label. */
  labelledBy?: string;
}) {
  if (!collections) {
    return <p className="text-[12.5px] text-muted">Your collections haven’t loaded yet.</p>;
  }
  if (!collections.length) {
    return <p className="text-[12.5px] text-muted">No collections yet — you can organise this later.</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : "Collections"}>
      {collections.map((c) => {
        const on = value.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])}
            className={cn(
              "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition",
              on ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
            )}
          >
            {on ? <Check className="size-3.5 shrink-0" /> : null}
            <span className="truncate">{c.name}</span>
            {c.visibility === "private" ? (
              <>
                <Lock className={cn("size-3 shrink-0", on ? "opacity-80" : "text-faint")} />
                <span className="sr-only">(private)</span>
              </>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
