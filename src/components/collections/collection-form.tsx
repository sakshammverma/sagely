"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { CategoryPicker } from "@/components/feed/fields";
import type { CollectionDTO, CoverStyle } from "@/components/feed/types";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { Dialog, onRadioKeyDown } from "@/components/ui/interactive";
import { requestJson } from "@/lib/api";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { CollectionVisibility } from "@/lib/social-types";
import { cn } from "@/lib/utils";
import { COVER_STYLE_CLASSES } from "./cover";
import { VISIBILITY } from "./visibility";

const groupLabel = "mb-1.5 text-[13px] font-medium text-ink-soft";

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
  const [asking, setAsking] = useState(false);
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);

  // showModal() focuses the close button first; start in the name field instead.
  useEffect(() => nameRef.current?.focus(), []);

  const dirty =
    name.trim() !== (collection?.name ?? "") ||
    description.trim() !== (collection?.description ?? "").trim() ||
    defaultCategory !== (collection?.defaultCategory ?? null) ||
    coverStyle !== (collection?.coverStyle ?? "forest") ||
    visibility !== (collection?.visibility ?? "private");
  const close = () => (dirty && !saving ? setAsking(true) : onClose());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      nameRef.current?.focus();
      return setError("Give your collection a name.");
    }
    setSaving(true);
    setError(null);
    const body = { name: name.trim(), description: description.trim(), defaultCategory, coverStyle, ...(collection ? {} : { visibility }) };
    const r = collection
      ? await requestJson<{ collection: CollectionDTO }>("PATCH", `/api/collections/${collection.id}`, body)
      : await requestJson<{ collection: CollectionDTO }>("POST", "/api/collections", body);
    setSaving(false);
    if (!r.ok) return setError(r.error.message);
    onSaved(r.collection);
  }

  return (
    <>
      <Dialog open={!asking} onClose={close} size="lg" title={collection ? "Edit collection" : "New collection"}>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input
              ref={nameRef}
              id={`${id}-name`}
              value={name}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              aria-invalid={error && !name.trim() ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              placeholder="e.g. Design Inspiration"
            />
          </div>
          <div>
            <Label htmlFor={`${id}-desc`}>Description</Label>
            <Textarea id={`${id}-desc`} aria-describedby={`${id}-count`} rows={2} maxLength={280} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What goes in here? (optional)" />
            <p id={`${id}-count`} className="mt-1 text-right text-[12px] tabular-nums text-muted">
              {description.length}/280
            </p>
          </div>
          <div>
            <p className={groupLabel}>Default category</p>
            <p className="-mt-1 mb-2 text-[12px] text-muted">Saves added here without a category get this one.</p>
            <CategoryPicker value={defaultCategory} onChange={setDefaultCategory} />
          </div>
          <div>
            <p id={`${id}-cover`} className={groupLabel}>
              Cover colour
            </p>
            <p className="-mt-1 mb-2 text-[12px] text-muted">Used until you pick a reel as the cover.</p>
            <div className="flex gap-2" role="radiogroup" aria-labelledby={`${id}-cover`} onKeyDown={onRadioKeyDown}>
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-label={`${s[0].toUpperCase()}${s.slice(1)}`}
                  aria-checked={coverStyle === s}
                  tabIndex={coverStyle === s ? 0 : -1}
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
              <p className={groupLabel}>Who can see it</p>
              <VisibilityPicker value={visibility} onChange={setVisibility} />
            </div>
          ) : null}
          {error ? <p id={`${id}-error`} role="alert" className="rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[13px] text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {collection ? "Save changes" : "Create collection"}
            </Button>
          </div>
        </form>
      </Dialog>
      <ConfirmDialog
        open={asking}
        title={collection ? "Discard your changes?" : "Discard this collection?"}
        description="What you’ve entered hasn’t been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={onClose}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

export function VisibilityPicker({
  value,
  onChange,
  busy,
  immediate,
}: {
  value: CollectionVisibility;
  onChange: (v: CollectionVisibility) => void;
  /** Ignores changes without disabling the buttons, which would drop keyboard focus. */
  busy?: boolean;
  /** Choosing saves straight away, so arrow keys only move focus and Space or Enter chooses. */
  immediate?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Visibility" aria-busy={busy || undefined} onKeyDown={onRadioKeyDown} className="grid gap-2 sm:grid-cols-3">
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
            tabIndex={on ? 0 : -1}
            data-locked={immediate || undefined}
            aria-disabled={busy || undefined}
            onClick={() => {
              if (!busy) onChange(v);
            }}
            className={cn(
              "rounded-2xl border p-3.5 text-left transition aria-disabled:opacity-60",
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
