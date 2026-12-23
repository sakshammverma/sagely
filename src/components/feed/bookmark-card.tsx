"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Eye, EyeOff, FolderPlus, ImageIcon, Pencil, Sparkles, Trash2, X } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge, Input, Label, Textarea } from "@/components/ui/primitives";
import { Dialog, Switch } from "@/components/ui/interactive";
import { useToast } from "@/components/ui/toast";
import { ReelCard } from "@/components/social/reel-card";
import type { FeedCategoryKey } from "@/lib/feed-categories";
import { logToToday, patchBookmark, removeBookmark, useReturnFocus } from "./client";
import { CategoryPicker, CharsLeft, CollectionPicker, GroupLabel, TagInput } from "./fields";
import { OverflowMenu, type MenuItem } from "./menu";
import type { CollectionDTO, OwnerBookmarkDTO } from "./types";

/**
 * A saved reel with owner actions: edit, collections, log, hide, repurpose, remove.
 * Extra menu items (e.g. "Remove from collection") can be passed in.
 */
export function BookmarkCard({
  bookmark,
  collections,
  onChange,
  onRemoved,
  onLogged,
  extraItems = [],
  footer,
}: {
  bookmark: OwnerBookmarkDTO;
  collections: CollectionDTO[] | null;
  onChange: (b: OwnerBookmarkDTO) => void;
  onRemoved: (id: string) => void;
  onLogged?: () => void;
  extraItems?: MenuItem[];
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<null | "details" | "collections">(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function toggleHidden() {
    if (pending.current) return;
    pending.current = true;
    const res = await patchBookmark(bookmark.bookmarkId, { hidden: !bookmark.hidden });
    pending.current = false;
    if (!res.ok) return toast(res.error.message, "error");
    onChange(res.bookmark);
    toast(res.bookmark.hidden ? "Hidden from public pages" : "Visible in your public collections again");
  }

  async function log() {
    if (pending.current) return;
    pending.current = true;
    const res = await logToToday(bookmark.bookmarkId);
    pending.current = false;
    if (!res.ok) return toast(res.error.message, "error");
    toast("Logged to today");
    onLogged?.();
  }

  async function remove() {
    setBusy(true);
    const res = await removeBookmark(bookmark.bookmarkId);
    setBusy(false);
    if (!res.ok) return toast(res.error.message, "error");
    setConfirmRemove(false);
    onRemoved(bookmark.bookmarkId);
    toast("Removed from your feed");
  }

  const items: MenuItem[] = [
    { label: "Edit details", icon: <Pencil />, onSelect: () => setEditing("details") },
    { label: "Add to collection", icon: <FolderPlus />, onSelect: () => setEditing("collections") },
    { label: "Log to today", icon: <CalendarPlus />, onSelect: log },
    ...extraItems,
    {
      label: bookmark.hidden ? "Show on public pages" : "Hide from public",
      icon: bookmark.hidden ? <Eye /> : <EyeOff />,
      onSelect: toggleHidden,
    },
    {
      label: "Repurpose this",
      icon: <Sparkles />,
      onSelect: () => router.push(`/app/create?url=${encodeURIComponent(bookmark.url)}`),
    },
    { label: "Remove from feed", icon: <Trash2 />, danger: true, onSelect: () => setConfirmRemove(true) },
  ];

  const inCollections = (collections ?? []).filter((c) => bookmark.collectionIds.includes(c.id));

  return (
    <>
      <ReelCard
        reel={bookmark}
        actions={<OverflowMenu items={items} label={`Actions for ${bookmark.title ?? "this save"}`} />}
        footer={
          <div className="space-y-2">
            {bookmark.hidden || inCollections.length ? (
              <div className="flex flex-wrap gap-1">
                {bookmark.hidden ? (
                  <Badge tone="warn" className="gap-1">
                    <EyeOff className="size-3" /> Hidden
                  </Badge>
                ) : null}
                {inCollections.slice(0, 3).map((c) => (
                  <Badge key={c.id} tone="outline" className="max-w-full">
                    <span className="truncate">{c.name}</span>
                  </Badge>
                ))}
                {inCollections.length > 3 ? <Badge tone="outline">+{inCollections.length - 3}</Badge> : null}
              </div>
            ) : null}
            {!bookmark.metadataAvailable && !bookmark.customTitle ? (
              <button type="button" onClick={() => setEditing("details")} className="-my-1.5 inline-flex min-h-8 items-center gap-1 text-[12px] font-medium text-sage hover:underline">
                <ImageIcon className="size-3.5" /> Add a title
              </button>
            ) : null}
            {footer}
          </div>
        }
      />
      {editing ? (
        <EditBookmarkDialog
          bookmark={bookmark}
          collections={collections}
          focus={editing}
          onClose={() => setEditing(null)}
          onSaved={(b) => {
            onChange(b);
            setEditing(null);
            toast("Saved");
          }}
        />
      ) : null}
      <Dialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Remove this save?"
        description="It will be removed from your feed, every collection and your daily log. The original post isn’t affected."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmRemove(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} leading={<Trash2 className="size-4" />} onClick={remove}>
            Remove
          </Button>
        </div>
      </Dialog>
    </>
  );
}

export function EditBookmarkDialog({
  bookmark,
  collections,
  focus,
  onClose,
  onSaved,
}: {
  bookmark: OwnerBookmarkDTO;
  collections: CollectionDTO[] | null;
  focus: "details" | "collections";
  onClose: () => void;
  onSaved: (b: OwnerBookmarkDTO) => void;
}) {
  const toast = useToast();
  const [customTitle, setCustomTitle] = useState(bookmark.customTitle ?? "");
  const [note, setNote] = useState(bookmark.note);
  const [category, setCategory] = useState<FeedCategoryKey | null>(bookmark.category);
  const [tags, setTags] = useState(bookmark.tags);
  const [hidden, setHidden] = useState(bookmark.hidden);
  const [collectionIds, setCollectionIds] = useState(bookmark.collectionIds);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const uid = useId();
  useReturnFocus();

  const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty =
    customTitle !== (bookmark.customTitle ?? "") ||
    note !== bookmark.note ||
    category !== bookmark.category ||
    hidden !== bookmark.hidden ||
    !sameList(tags, bookmark.tags) ||
    !sameList(collectionIds, bookmark.collectionIds);
  const requestClose = () => (dirty ? setAsking(true) : onClose());
  const noCollections = focus === "collections" && collections?.length === 0;

  async function save() {
    setSaving(true);
    const res = await patchBookmark(bookmark.bookmarkId, {
      customTitle: customTitle.trim() || null,
      note,
      category,
      tags,
      hidden,
      collectionIds,
    });
    setSaving(false);
    if (!res.ok) return toast(res.error.message, "error");
    onSaved(res.bookmark);
  }

  return (
    <>
      <Dialog open={!asking} onClose={requestClose} size="lg" title={focus === "collections" ? "Collections" : "Edit save"}>
        <div className="space-y-5">
          {focus === "collections" ? (
            <div>
              <p className="mb-2 text-[13px] text-muted">Pick every collection this reel belongs in.</p>
              <CollectionPicker collections={collections} value={collectionIds} onChange={setCollectionIds} />
            </div>
          ) : (
            <>
              <div>
                <Label htmlFor={`${uid}-title`}>Title</Label>
                <Input
                  id={`${uid}-title`}
                  value={customTitle}
                  maxLength={140}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={bookmark.sourceTitle ?? "Add a title you’ll recognise"}
                />
                {bookmark.sourceTitle ? <p className="mt-1 text-[12px] text-muted">Leave empty to use the original title.</p> : null}
              </div>
              <div>
                <GroupLabel>Category</GroupLabel>
                <CategoryPicker value={category} onChange={setCategory} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor={`${uid}-note`}>Note</Label>
                  <Textarea id={`${uid}-note`} rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                  <CharsLeft value={note} max={1000} />
                </div>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor={`${uid}-tags`}>Tags</Label>
                    <TagInput id={`${uid}-tags`} value={tags} onChange={setTags} />
                  </div>
                  <Switch
                    checked={hidden}
                    onChange={setHidden}
                    label="Hide from public"
                    description="Never shown on your profile or shared pages, even inside a public collection."
                  />
                </div>
              </div>
              <div>
                <GroupLabel id={`${uid}-collections`}>Collections</GroupLabel>
                <CollectionPicker labelledBy={`${uid}-collections`} collections={collections} value={collectionIds} onChange={setCollectionIds} />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={requestClose} leading={<X className="size-4" />}>
              Cancel
            </Button>
            {noCollections ? (
              <LinkButton href="/app/collections">Create a collection</LinkButton>
            ) : (
              <Button loading={saving} onClick={save}>
                Save changes
              </Button>
            )}
          </div>
        </div>
      </Dialog>
      <ConfirmDialog
        open={asking}
        title="Discard your changes?"
        description="What you changed on this save will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={onClose}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
