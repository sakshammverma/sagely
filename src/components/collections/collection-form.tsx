"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { CategoryPicker } from "@/components/feed/fields";
import type { CollectionDTO, CoverStyle } from "@/components/feed/types";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/interactive";
import { requestJson } from "@/lib/api";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { CollectionVisibility } from "@/lib/social-types";
import { cn } from "@/lib/utils";
import { COVER_STYLE_CLASSES } from "./cover";
import { VISIBILITY } from "./visibility";

const STYLES: CoverStyle[] = ["forest", "sage", "cream", "ink"];

/** Create (no `collection`) or edit a collection's details. */
export function CollectionFormDialog({
  open,
  onClose,
  onSaved,
  collection,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (c: CollectionDTO) => void;
  collection?: CollectionDTO;
}) {
  return open ? <Form onClose={onClose} onSaved={onSaved} collection={collection} /> : null;
}

function Form({ onClose, onSaved, collection }: { onClose: () => void; onSaved: (c: CollectionDTO) => void; collection?: CollectionDTO }) {
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [defaultCategory, setDefaultCategory] = useState<FeedCategoryKey | null>(collection?.defaultCategory ?? null);
  const [coverStyle, setCoverStyle] = useState<CoverStyle>(collection?.coverStyle ?? "forest");
  const [visibility, setVisibility] = useState<CollectionVisibility>(collection?.visibility ?? "private");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give your collection a name.");
    setSaving(true);
    setError(null);
    const body = { name: name.trim(), description, defaultCategory, coverStyle, ...(collection ? {} : { visibility }) };
    const r = collection
      ? await requestJson<{ collection: CollectionDTO }>("PATCH", `/api/collections/${collection.id}`, body)
      : await requestJson<{ collection: CollectionDTO }>("POST", "/api/collections", body);
    setSaving(false);
    if (!r.ok) return setError(r.error.message);
    onSaved(r.collection);
  }

  return (
    <Dialog open onClose={onClose} size="lg" title={collection ? "Edit collection" : "New collection"}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <Label htmlFor="col-name">Name</Label>
          <Input id="col-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus placeholder="e.g. Design Inspiration" />
        </div>
        <div>
          <Label htmlFor="col-desc">Description</Label>
          <Textarea id="col-desc" rows={2} maxLength={280} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What goes in here? (optional)" />
        </div>
        <div>
          <Label>Default category</Label>
          <p className="-mt-1 mb-2 text-[12px] text-muted">Saves added here without a category get this one.</p>
          <CategoryPicker value={defaultCategory} onChange={setDefaultCategory} />
        </div>
        <div>
          <Label>Cover colour</Label>
          <p className="-mt-1 mb-2 text-[12px] text-muted">Used until you pick a reel as the cover.</p>
          <div className="flex gap-2">
            {STYLES.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`${s} cover`}
                aria-pressed={coverStyle === s}
                onClick={() => setCoverStyle(s)}
                className={cn(
                  "grid size-10 place-items-center rounded-xl border border-line",
                  COVER_STYLE_CLASSES[s],
                  coverStyle === s && "ring-2 ring-wine ring-offset-2 ring-offset-surface",
                )}
              >
                {coverStyle === s ? <Check className="size-4" /> : null}
              </button>
            ))}
          </div>
        </div>
        {!collection ? (
          <div>
            <Label>Who can see it</Label>
            <VisibilityPicker value={visibility} onChange={setVisibility} />
          </div>
        ) : null}
        {error ? <p className="rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[13px] text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {collection ? "Save changes" : "Create collection"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function VisibilityPicker({
  value,
  onChange,
  disabled,
}: {
  value: CollectionVisibility;
  onChange: (v: CollectionVisibility) => void;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Visibility" className="grid gap-2 sm:grid-cols-3">
      {(["private", "unlisted", "public"] as CollectionVisibility[]).map((v) => {
        const meta = VISIBILITY[v];
        const Icon = meta.icon;
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(v)}
            className={cn(
              "rounded-2xl border p-3.5 text-left transition disabled:opacity-60",
              on ? "border-primary bg-accent/40 shadow-soft" : "border-line bg-surface hover:border-line-strong",
            )}
          >
            <span className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
              <Icon className={cn("size-4", on ? "text-primary" : "text-muted")} /> {meta.label}
            </span>
            <span className="mt-1 block text-[12px] leading-snug text-muted">{meta.description}</span>
          </button>
        );
      })}
    </div>
  );
}
