"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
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
import { CategoryPicker, CharsLeft, CollectionPicker, GroupLabel, TagInput } from "./fields";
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
  onDirtyChange,
  autoFocus,
  bare,
}: {
  /** null while they are loading. */
  collections: CollectionDTO[] | null;
  initialUrl?: string;
  presetCollectionIds?: string[];
  onSaved: (r: SaveResult) => void;
  onCancel?: () => void;
  /** Reports whether closing now would lose something the user entered. */
  onDirtyChange?: (dirty: boolean) => void;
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
  const request = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const link = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLParagraphElement>(null);
  const uid = useId();

  // Each step replaces the form that had focus, so hand focus on once the next one is on screen.
  const focusNext = useRef<"title" | "link" | "root" | null>(null);
  useEffect(() => {
    const next = focusNext.current;
    focusNext.current = null;
    if (next === "title") title.current?.focus();
    else if (next === "link") {
      link.current?.focus();
      link.current?.select();
    }
    else if (next === "root") root.current?.focus({ preventScroll: true });
  }, [preview]);

  const dirty = Boolean(
    customTitle.trim() ||
      note.trim() ||
      category ||
      tags.length ||
      !logIt ||
      collectionIds.length !== presetCollectionIds.length ||
      collectionIds.some((id) => !presetCollectionIds.includes(id)),
  );
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  async function resolve(target: string, moveFocus = false) {
    const u = target.trim();
    if (!u) return;
    const seq = ++request.current;
    setLoading(true);
    setError(null);
    const res = await getJson<{ preview: ReelPreviewDTO }>(`/api/bookmarks/preview?url=${encodeURIComponent(u)}`);
    if (seq !== request.current) return;
    setLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      setPreview(null);
      return;
    }
    if (moveFocus) focusNext.current = "title";
    setPreview(res.preview);
  }

  function editUrl(next: string) {
    // An answer for the previous link must not open a preview for it.
    request.current++;
    setLoading(false);
    setError(null);
    setUrl(next);
  }

  /** Back to the link step; what was typed about the reel is kept. */
  function changeLink() {
    focusNext.current = "link";
    setPreview(null);
    setError(null);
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
    focusNext.current = "root";
    reset();
  }

  const inheritedCategory = !category
    ? collections?.find((c) => collectionIds.includes(c.id) && c.defaultCategory)?.defaultCategory ?? null
    : null;

  const body = (
    <>
      {!preview ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void resolve(url, true);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              ref={link}
              value={url}
              onChange={(e) => editUrl(e.target.value)}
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
                <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted">
                  <PlatformGlyph platform={preview.platform} />
                  <span className="truncate">{preview.creatorName ?? (preview.platform === "youtube" ? "YouTube" : "Instagram")}</span>
                </p>
                <button
                  type="button"
                  onClick={changeLink}
                  className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink"
                  aria-label="Use a different link"
                  title="Use a different link"
                >
                  <RotateCcw className="size-4" />
                </button>
              </div>
              <p ref={title} tabIndex={-1} className="mt-0.5 line-clamp-2 break-words text-[14.5px] font-medium leading-snug text-ink">
                {preview.title ?? "No title shared by the platform"}
              </p>
              <a href={preview.url} target="_blank" rel="noopener noreferrer" className="block truncate py-1.5 text-[12px] text-sage hover:underline">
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
            <GroupLabel>Category</GroupLabel>
            <CategoryPicker value={category} onChange={setCategory} />
            {inheritedCategory ? (
              <p className="mt-1.5 text-[12px] text-muted">Will use the collection’s default: {categoryMeta(inheritedCategory)?.label}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={`${uid}-note`}>Why it caught your eye</Label>
              <Textarea id={`${uid}-note`} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note — only you see it unless the reel is in a public collection." />
              <CharsLeft value={note} max={1000} />
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor={`${uid}-tags`}>Tags</Label>
                <TagInput id={`${uid}-tags`} value={tags} onChange={setTags} />
              </div>
              {preview.metadataAvailable ? (
                <div>
                  <Label htmlFor={`${uid}-title`}>Custom title (optional)</Label>
                  <Input id={`${uid}-title`} value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} maxLength={140} placeholder={preview.title ?? ""} />
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <GroupLabel id={`${uid}-collections`}>Collections</GroupLabel>
            <CollectionPicker labelledBy={`${uid}-collections`} collections={collections} value={collectionIds} onChange={setCollectionIds} />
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

  if (bare) {
    return (
      <div ref={root} tabIndex={-1} className="outline-none">
        {body}
      </div>
    );
  }
  return <div ref={root} tabIndex={-1} className="outline-none rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5">{body}</div>;
}

function ErrorNote({ message, className }: { message: string; className?: string }) {
  return (
    <p role="alert" className={cn("flex gap-2 rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[13px] leading-snug text-danger", className)}>
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}
