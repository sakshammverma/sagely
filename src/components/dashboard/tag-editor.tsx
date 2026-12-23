"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";

const MAX_LENGTH = 32;

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const add = () => {
    const fresh = draft
      .split(",")
      .map((t) => t.trim().replace(/^#+/, "").trim().toLowerCase().slice(0, MAX_LENGTH))
      .filter((t) => t && !tags.includes(t));
    if (fresh.length) onChange([...tags, ...new Set(fresh)]);
    setDraft("");
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex h-7 max-w-full items-center gap-1 rounded-full bg-accent pl-2.5 pr-0.5 text-[12px] font-medium text-primary-deep pointer-coarse:h-9"
        >
          <span className="truncate">{t}</span>
          <button
            type="button"
            onClick={(e) => {
              onChange(tags.filter((x) => x !== t));
              // The button disappears: keep keyboard focus nearby (detail 0 = not a tap, which would open the touch keyboard).
              if (e.detail === 0) input.current?.focus();
            }}
            className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-surface/70 pointer-coarse:size-8"
            aria-label={`Remove tag ${t}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <span className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-line-strong pl-2.5 pr-0.5 focus-within:border-sage focus-within:ring-2 focus-within:ring-accent pointer-coarse:h-9">
        <input
          ref={input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add tag"
          aria-label="New tag"
          enterKeyHint="done"
          className="h-full w-20 bg-transparent text-[12px] placeholder:text-faint focus:outline-none"
        />
        <button
          type="button"
          onClick={add}
          className="grid size-6 place-items-center rounded-full text-muted hover:bg-cream pointer-coarse:size-8"
          aria-label="Add tag"
        >
          <Plus className="size-3" />
        </button>
      </span>
    </div>
  );
}
