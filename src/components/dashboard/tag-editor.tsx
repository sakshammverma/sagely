"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const t = draft.trim().replace(/^#/, "").toLowerCase().slice(0, 32);
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setDraft("");
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex h-7 items-center gap-1 rounded-full bg-accent pl-2.5 pr-1 text-[12px] font-medium text-primary-deep"
        >
          {t}
          <button
            type="button"
            onClick={() => onChange(tags.filter((x) => x !== t))}
            className="grid size-5 place-items-center rounded-full hover:bg-surface/70"
            aria-label={`Remove tag ${t}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <span className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-line-strong pl-2.5 pr-1 focus-within:border-sage">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add tag"
          aria-label="Add tag"
          className="w-20 bg-transparent text-[12px] placeholder:text-faint focus:outline-none"
        />
        <button
          type="button"
          onClick={add}
          className="grid size-5 place-items-center rounded-full text-muted hover:bg-cream"
          aria-label="Add tag"
        >
          <Plus className="size-3" />
        </button>
      </span>
    </div>
  );
}
