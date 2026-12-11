"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, BookmarkPlus, Info, Link2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { Switch } from "@/components/ui/interactive";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { getJson, postJson } from "@/lib/api";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import { categoryMeta } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import { localToday } from "./client";
import { CategoryPicker, CollectionPicker, TagInput } from "./fields";
import type { CollectionDTO, OwnerBookmarkDTO, ReelPreviewDTO } from "./types";

export type SaveResult = { bookmark: OwnerBookmarkDTO; existed: boolean; logId: string | null };

/**
 * Paste a link → see what the platform shares about it → choose category,
 * note, tags, collections → save (and optionally log it to today).
 */
export function SaveComposer({
  collections,
  initialUrl = "",
  presetCollectionIds = [],
  onSaved,
  onCancel,
  autoFocus,
  bare,
}: {
  collections: CollectionDTO[];
  initialUrl?: string;
  presetCollectionIds?: string[];
  onSaved: (r: SaveResult) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  /** Render without the outer card chrome (e.g. inside a dialog). */
  bare?: boolean;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [preview, setPreview] = useState<ReelPreviewDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState<FeedCategoryKey | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [collectionIds, setCollectionIds] = useState<string[]>(presetCollectionIds);
  const [logIt, setLogIt] = useState(true);
  const booted = useRef(false);

  async function resolve(target: string) {
    const u = target.trim();
    if (!u) return;
    setLoading(true);
    setError(null);
    const res = await getJson<{ preview: ReelPreviewDTO }>(`/api/bookmarks/preview?url=${encodeURIComponent(u)}`);
    setLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      setPreview(null);
      return;
    }
    setPreview(res.preview);
  }

  // Prefill from ?save=… (deferred so it never sets state during render/effect body).
  useEffect(() => {
    if (!initialUrl || booted.current) return;
    const t = setTimeout(() => {
      booted.current = true;
      void resolve(initialUrl);
    }, 0);
    return () => clearTimeout(t);
  }, [initialUrl]);

  function reset() {
    setPreview(null);
    setUrl("");
    setError(null);
    setCustomTitle("");
    setNote("");
    setCategory(null);
    setTags([]);
    setCollectionIds(presetCollectionIds);
    setLogIt(true);
  }

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (!preview) return;
    setSaving(true);
    setError(null);
    const res = await postJson<SaveResult>("/api/bookmarks", {
      url: preview.url,
      customTitle: customTitle.trim() || null,
      note,
      category,
      tags,
      collectionIds,
      log: logIt ? { localDate: localToday() } : null,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    onSaved({ bookmark: res.bookmark, existed: res.existed, logId: res.logId });
    reset();
  }

  const inheritedCategory = !category
    ? collections.find((c) => collectionIds.includes(c.id) && c.defaultCategory)?.defaultCategory ?? null
    : null;

  const body = (
    <>
      {!preview ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void resolve(url);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste an Instagram Reel or YouTube link"
              inputMode="url"
              autoFocus={autoFocus}
              aria-label="Reel or video link"
              className="h-11 pl-10"
            />
          </div>
          <Button type="submit" size="md" className="h-11" loading={loading} disabled={!url.trim()} trailing={<ArrowRight className="size-4" />}>
            Continue
          </Button>
        </form>
      ) : (
        <form onSubmit={save} className="space-y-5">
          <div className="flex gap-3.5">
            <div
              className={cn(
                "group relative shrink-0 overflow-hidden rounded-xl border border-line bg-cream",
                preview.kind === "reel" || preview.kind === "short" ? "aspect-[4/5] w-20" : "aspect-video w-32",
              )}
            >
              <ReelThumb reel={preview} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[12px] text-muted">
                  <PlatformGlyph platform={preview.platform} />
                  {preview.creatorName ?? (preview.platform === "youtube" ? "YouTube" : "Instagram")}
                </p>
                <button
                  type="button"
                  onClick={reset}
                  className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink"
                  aria-label="Use a different link"
                  title="Use a different link"
                >
                  <RotateCcw className="size-4" />
                </button>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[14.5px] font-medium leading-snug text-ink">
                {preview.title ?? "No title shared by the platform"}
              </p>
              <a href={preview.url} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-[12px] text-sage hover:underline">
                {preview.url}
              </a>
            </div>
          </div>

          {preview.existingBookmarkId ? (
            <p className="flex gap-2 rounded-xl border border-line bg-cream/60 px-3 py-2 text-[12.5px] leading-snug text-ink-soft">
              <Info className="mt-0.5 size-4 shrink-0 text-sage" />
              Already in your feed. Saving again adds it to the collections you pick (and today’s log) without overwriting your notes.
            </p>
          ) : null}

          {!preview.metadataAvailable ? (
            <div className="space-y-1.5">
              <p className="flex gap-2 text-[12.5px] leading-snug text-warn">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {preview.platform === "instagram"
                  ? "Instagram didn’t share a title or preview for this post (Meta oEmbed access isn’t configured). Add a title so you’ll recognise it."
                  : "The platform didn’t share details for this link. Add a title so you’ll recognise it."}
              </p>
              <Input
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                maxLength={140}
                placeholder="e.g. Dog learns to skateboard"
                aria-label="Title"
              />
            </div>
          ) : null}

          <div>
            <Label>Category</Label>
            <CategoryPicker value={category} onChange={setCategory} />
            {inheritedCategory ? (
              <p className="mt-1.5 text-[12px] text-muted">Will use the collection’s default: {categoryMeta(inheritedCategory)?.label}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="save-note">Why it caught your eye</Label>
              <Textarea id="save-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note — only you see it unless the reel is in a public collection." />
            </div>
            <div className="space-y-4">
              <div>
                <Label>Tags</Label>
                <TagInput value={tags} onChange={setTags} />
              </div>
              {preview.metadataAvailable ? (
                <div>
                  <Label htmlFor="save-title">Custom title (optional)</Label>
                  <Input id="save-title" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} maxLength={140} placeholder={preview.title ?? ""} />
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <Label>Collections</Label>
            <CollectionPicker collections={collections} value={collectionIds} onChange={setCollectionIds} />
          </div>

          <div className="rounded-2xl border border-line bg-canvas/60 p-3.5">
            <Switch checked={logIt} onChange={setLogIt} label="Log to today’s feed" description="Counts toward your daily streak and weekly recap." />
          </div>

          {error ? <ErrorNote message={error} /> : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onCancel ? (
              <Button variant="ghost" onClick={onCancel}>
                Cancel
              </Button>
            ) : null}
            <Button type="submit" loading={saving} leading={<BookmarkPlus className="size-4" />}>
              {preview.existingBookmarkId ? "Update save" : "Save to My Feed"}
            </Button>
          </div>
        </form>
      )}
      {!preview && error ? <ErrorNote message={error} className="mt-3" /> : null}
    </>
  );

  if (bare) return body;
  return <div className="rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">{body}</div>;
}

function ErrorNote({ message, className }: { message: string; className?: string }) {
  return (
    <p role="alert" className={cn("flex gap-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[13px] leading-snug text-danger", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}
