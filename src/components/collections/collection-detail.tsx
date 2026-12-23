"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, ExternalLink, FolderMinus, ImageIcon, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useMe } from "@/components/app/me";
import { PageHeader } from "@/components/app/page-header";
import { SignedOutPrompt } from "@/components/feed/feed-parts";
import { shareUrl, useCollections } from "@/components/feed/client";
import { SaveComposer } from "@/components/feed/save-composer";
import { SavesGrid } from "@/components/feed/saves-grid";
import type { CollectionDTO, OwnerBookmarkDTO } from "@/components/feed/types";
import { PlatformGlyph, ReelThumb } from "@/components/social/reel-card";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, EmptyState, fieldClass } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
import { useToast } from "@/components/ui/toast";
import { getJson, requestJson } from "@/lib/api";
import { categoryMeta } from "@/lib/feed-categories";
import type { CollectionVisibility } from "@/lib/social-types";
import type { ApiErrorBody } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CollectionCover } from "./cover";
import { CollectionFormDialog, VisibilityPicker } from "./collection-form";
import { VisibilityBadge } from "./visibility";

export function CollectionDetail({ id }: { id: string }) {
  const me = useMe();
  if (me.loading) return <DetailSkeleton />;
  if (!me.data) {
    return (
      <DetailError title="Couldn’t check your account">
        <LoadError title="Couldn’t check your account" message="Check your connection and try again." onRetry={me.refresh} />
      </DetailError>
    );
  }
  if (!me.data.user) {
    return (
      <>
        <PageHeader title="Collections" />
        <SignedOutPrompt
          next={`/app/collections/${id}`}
          title="Sign in to manage this collection"
          body="Collections belong to your account. Sign in to view and edit it."
        />
      </>
    );
  }
  return <SignedInDetail id={id} username={me.data.profile?.username ?? null} />;
}

function BackLink() {
  return (
    <div>
      <Link href="/app/collections" className="-my-1.5 inline-flex items-center gap-1.5 py-1.5 text-[13px] font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Collections
      </Link>
    </div>
  );
}

function DetailError({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-6">
      <BackLink />
      <h1 className="sr-only">{title}</h1>
      {children}
    </div>
  );
}

function SignedInDetail({ id, username }: { id: string; username: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [collection, setCollection] = useState<CollectionDTO | null>(null);
  const [error, setError] = useState<ApiErrorBody | null>(null);
  const [version, setVersion] = useState(0);
  const { collections, refresh: refreshAll } = useCollections(true);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resettingCover, setResettingCover] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ collection: CollectionDTO }>(`/api/collections/${id}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setCollection(r.collection);
        setError(null);
      } else setError(r.error);
    });
    return () => ctrl.abort();
  }, [id, version]);

  const refresh = () => {
    setVersion((v) => v + 1);
    refreshAll();
  };

  async function patch(body: Record<string, unknown>, success?: string) {
    const r = await requestJson<{ collection: CollectionDTO }>("PATCH", `/api/collections/${id}`, body);
    if (!r.ok) {
      toast(r.error.message, "error");
      return false;
    }
    setCollection(r.collection);
    refreshAll();
    if (success) toast(success);
    return true;
  }

  async function removeFromCollection(bookmarkId: string, drop: () => void) {
    const r = await requestJson<{ collection: CollectionDTO }>("DELETE", `/api/collections/${id}/items`, { bookmarkId });
    if (!r.ok) return toast(r.error.message, "error");
    setCollection(r.collection);
    drop();
    toast("Removed from this collection (still in My Feed)");
  }

  async function del() {
    setBusy(true);
    const r = await requestJson<object>("DELETE", `/api/collections/${id}`);
    if (!r.ok) {
      setBusy(false);
      return toast(r.error.message, "error");
    }
    // Stay busy until the page changes, so the deleted collection can’t be deleted again.
    toast("Collection deleted — your saves are still in My Feed");
    router.push("/app/collections");
  }

  if (error?.code === "not_found" && !busy) {
    return (
      <DetailError title="Collection not found">
        <Card>
          <EmptyState
            title="Collection not found"
            description={error.message}
            action={
              <LinkButton href="/app/collections" variant="secondary">
                Back to collections
              </LinkButton>
            }
          />
        </Card>
      </DetailError>
    );
  }
  // A failed background refresh keeps showing the collection we already have.
  if (error && !collection) {
    return (
      <DetailError title="Couldn’t load this collection">
        <LoadError
          title="Couldn’t load this collection"
          message={error.message}
          onRetry={() => {
            setError(null);
            setVersion((v) => v + 1);
          }}
        />
      </DetailError>
    );
  }
  if (!collection) return <DetailSkeleton />;

  const cat = categoryMeta(collection.defaultCategory);

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="grid gap-5 md:grid-cols-[260px_minmax(0,1fr)] md:items-end">
        <CollectionCover
          name={collection.name}
          coverUrl={collection.coverUrl}
          coverStyle={collection.coverStyle}
          className="aspect-[4/3] rounded-3xl border border-line shadow-soft"
          large
        />
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <VisibilityBadge visibility={collection.visibility} />
            {cat ? (
              <span className="inline-flex items-center gap-1 text-[12px] text-muted">
                <span className="size-1.5 rounded-full" style={{ background: cat.color }} /> Default: {cat.label}
              </span>
            ) : null}
          </div>
          <h1 className="font-display text-[38px] leading-[1.05] tracking-[-0.015em] text-ink break-words sm:text-[46px]">{collection.name}</h1>
          {collection.description ? <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-[14.5px] leading-relaxed text-muted">{collection.description}</p> : null}
          <p className="mt-2 text-[12.5px] tabular-nums text-muted">
            {collection.itemCount} reel{collection.itemCount === 1 ? "" : "s"}
            {collection.hiddenCount ? ` · ${collection.hiddenCount} hidden from public` : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button leading={<Plus className="size-4" />} onClick={() => setAdding(true)}>
              Add reels
            </Button>
            <Button variant="secondary" leading={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            {collection.coverBookmarkId ? (
              <Button
                variant="ghost"
                loading={resettingCover}
                onClick={async () => {
                  setResettingCover(true);
                  await patch({ coverBookmarkId: null }, "Cover reset");
                  setResettingCover(false);
                }}
              >
                Reset cover
              </Button>
            ) : null}
            <Button variant="danger" leading={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
        </div>
      </div>

      <SharingCard collection={collection} username={username} onPatch={patch} />

      <section>
        <h2 className="mb-3 font-display text-[26px] leading-none">In this collection</h2>
        <SavesGrid
          collections={collections}
          collectionId={collection.id}
          version={version}
          onMutate={() => setVersion((v) => v + 1)}
          extraItems={(b: OwnerBookmarkDTO, { drop }) => [
            { label: "Remove from collection", icon: <FolderMinus />, onSelect: () => removeFromCollection(b.bookmarkId, drop) },
            ...(b.thumbnailUrl
              ? [{ label: "Use as cover", icon: <ImageIcon />, onSelect: () => void patch({ coverBookmarkId: b.bookmarkId }, "Cover updated") }]
              : []),
          ]}
          empty={
            <Card>
              <EmptyState
                title="This collection is empty"
                description="Paste a new link or add reels you’ve already saved."
                action={
                  <Button leading={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                    Add reels
                  </Button>
                }
              />
            </Card>
          }
        />
      </section>

      <CollectionFormDialog
        open={editing}
        collection={collection}
        onClose={() => setEditing(false)}
        onSaved={(c) => {
          setCollection(c);
          setEditing(false);
          refreshAll();
          toast("Collection updated");
        }}
      />

      {adding ? (
        <AddReelsDialog
          collection={collection}
          collections={collections ?? []}
          onClose={() => setAdding(false)}
          onAdded={() => refresh()}
        />
      ) : null}

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete “${collection.name}”?`}
        description="The collection and its share links stop working. The reels stay in My Feed and any other collections."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} leading={<Trash2 className="size-4" />} onClick={del}>
            Delete collection
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function SharingCard({
  collection,
  username,
  onPatch,
}: {
  collection: CollectionDTO;
  username: string | null;
  onPatch: (body: Record<string, unknown>, success?: string) => Promise<boolean>;
}) {
  const toast = useToast();
  const [pending, setPending] = useState<CollectionVisibility | null>(null);
  const [rotating, setRotating] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const path =
    collection.visibility === "public"
      ? username
        ? `/u/${username}/${collection.slug}`
        : null
      : collection.visibility === "unlisted"
        ? `/c/${collection.shareToken}`
        : null;

  async function change(v: CollectionVisibility) {
    if (pending || v === collection.visibility) return;
    setPending(v);
    const label = v === "public" ? "Collection is now public" : v === "unlisted" ? "Collection is now unlisted" : "Collection is now private";
    await onPatch({ visibility: v }, label);
    setPending(null);
  }

  async function copy() {
    if (!path) return;
    try {
      await navigator.clipboard.writeText(shareUrl(path));
      toast("Link copied");
    } catch {
      toast("Couldn’t copy — select the link and copy it manually", "error");
    }
  }

  async function rotate() {
    setRotating(true);
    const ok = await onPatch({ rotateShareToken: true }, "New link created — the old one no longer works");
    setRotating(false);
    if (ok) setConfirmRotate(false);
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-[15px] font-semibold text-ink">Who can see this</h2>
        <p className="mt-0.5 text-[12.5px] text-muted">
          Items you mark “Hidden” never appear publicly, even here. Notes on public items are visible to viewers.
        </p>
      </div>
      <VisibilityPicker value={pending ?? (collection.visibility as CollectionVisibility)} onChange={change} busy={pending !== null} immediate />

      {collection.visibility !== "private" ? (
        <div className="mt-4 rounded-2xl border border-line bg-canvas/60 p-3.5">
          {path ? (
            <>
              <p className="mb-2 text-[12.5px] font-medium text-ink-soft">
                {collection.visibility === "public" ? "Public link" : "Secret link — anyone with it can view"}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input readOnly value={shareUrl(path)} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" className={cn(fieldClass, "h-10 font-mono text-[12.5px]")} />
                <div className="flex gap-2">
                  <Button variant="secondary" leading={<Copy className="size-4" />} onClick={copy}>
                    Copy
                  </Button>
                  <LinkButton href={path} target="_blank" variant="ghost" size="icon" aria-label="Open link in a new tab">
                    <ExternalLink className="size-4" />
                  </LinkButton>
                </div>
              </div>
              {collection.visibility === "unlisted" ? (
                <button
                  type="button"
                  onClick={() => setConfirmRotate(true)}
                  className="mt-1.5 inline-flex items-center gap-1.5 py-1.5 text-left text-[12.5px] font-medium text-sage hover:underline"
                >
                  <RefreshCw className="size-3.5" /> Reset link (stops the old one working)
                </button>
              ) : null}
            </>
          ) : (
            <p className="text-[12.5px] text-muted">Your profile username is still being set up — refresh in a moment to get the public link.</p>
          )}
        </div>
      ) : null}

      <Dialog
        open={confirmRotate}
        onClose={() => setConfirmRotate(false)}
        title="Reset the secret link?"
        description="Anyone using the current link will lose access. You’ll get a new link to share."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmRotate(false)}>
            Cancel
          </Button>
          <Button loading={rotating} leading={<RefreshCw className="size-4" />} onClick={rotate}>
            Reset link
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}

function AddReelsDialog({
  collection,
  collections,
  onClose,
  onAdded,
}: {
  collection: CollectionDTO;
  collections: CollectionDTO[];
  onClose: () => void;
  onAdded: () => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"existing" | "link">("existing");
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  // Once opened, the composer stays mounted so switching tabs doesn’t lose what was typed.
  const [linkOpened, setLinkOpened] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [found, setFound] = useState<{ items: OwnerBookmarkDTO[]; total: number; q: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState<string[]>([]);
  const [added, setAdded] = useState<string[]>([]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (mode !== "existing") return;
    const ctrl = new AbortController();
    const sp = new URLSearchParams({ limit: "60", sort: "newest" });
    if (debounced) sp.set("q", debounced);
    getJson<{ items: OwnerBookmarkDTO[]; total: number }>(`/api/bookmarks?${sp}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setFound({ items: r.items, total: r.total, q: debounced });
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [debounced, mode, attempt]);

  async function add(b: OwnerBookmarkDTO) {
    if (adding.includes(b.bookmarkId) || added.includes(b.bookmarkId)) return;
    setAdding((a) => [...a, b.bookmarkId]);
    const r = await requestJson<{ collection: CollectionDTO }>("POST", `/api/collections/${collection.id}/items`, { bookmarkId: b.bookmarkId });
    setAdding((a) => a.filter((x) => x !== b.bookmarkId));
    if (!r.ok) return toast(r.error.message, "error");
    setAdded((a) => [...a, b.bookmarkId]);
    onAdded();
  }

  const shown = (found?.items ?? []).filter((b) => !b.collectionIds.includes(collection.id) || added.includes(b.bookmarkId));
  const more = found ? found.total - found.items.length : 0;
  const nothing = !found
    ? ""
    : found.items.length === 0
      ? found.q
        ? `No saves match “${found.q}”.`
        : "No saves yet — paste a new link instead."
      : more > 0
        ? "The newest matches are already in this collection. Search to find others."
        : found.q
          ? "Everything matching is already in this collection."
          : "All your saves are already in this collection.";

  return (
    <>
    <Dialog open={!asking} onClose={() => (dirty ? setAsking(true) : onClose())} size="lg" title={`Add to ${collection.name}`}>
      <Segmented<"existing" | "link">
        value={mode}
        onChange={(m) => {
          setMode(m);
          if (m === "link") setLinkOpened(true);
        }}
        ariaLabel="Add from"
        stretch
        className="mb-5"
        options={[
          { value: "existing", label: "From my saves" },
          { value: "link", label: "Paste a new link" },
        ]}
      />
      {linkOpened ? (
        <div hidden={mode !== "link"}>
          <SaveComposer
            bare
            autoFocus
            collections={collections.length ? collections : [collection]}
            presetCollectionIds={[collection.id]}
            onDirtyChange={setDirty}
            onSaved={(r) => {
              if (!r.bookmark.collectionIds.includes(collection.id)) toast(`Saved to My Feed, but not added to ${collection.name}`, "info");
              else toast(r.existed ? "Added (it was already in your feed)" : "Saved and added");
              onAdded();
            }}
          />
        </div>
      ) : null}
      {mode === "existing" ? (
        <div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your saves" aria-label="Search your saves" className={cn(fieldClass, "h-10 pl-10")} />
          </div>
          {error ? (
            <LoadError
              title="Couldn’t load your saves"
              message={error}
              onRetry={() => {
                setError(null);
                setFound(null);
                setAttempt((n) => n + 1);
              }}
            />
          ) : !found ? (
            <div className="space-y-2" aria-busy="true">
              <div className="skeleton h-16 rounded-xl" />
              <div className="skeleton h-16 rounded-xl" />
            </div>
          ) : shown.length === 0 ? (
            <p role="status" className="break-words py-8 text-center text-[13px] text-muted">
              {nothing}
            </p>
          ) : (
            <ul className="thin-scroll max-h-[50vh] space-y-1.5 overflow-y-auto pr-1">
              {shown.map((b) => {
                const done = added.includes(b.bookmarkId);
                return (
                  <li key={b.bookmarkId} className="flex items-center gap-3 rounded-xl border border-line p-2">
                    <div className="aspect-video w-20 shrink-0 overflow-hidden rounded-lg bg-cream">
                      <ReelThumb reel={b} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[13.5px] font-medium text-ink">{b.title ?? "Untitled save"}</p>
                      <p className="flex items-center gap-1 text-[11.5px] text-muted">
                        <PlatformGlyph platform={b.platform} /> {b.creatorName ?? (b.platform === "youtube" ? "YouTube" : "Instagram")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={done ? "soft" : "secondary"}
                      disabled={done}
                      loading={adding.includes(b.bookmarkId)}
                      aria-label={`${done ? "Added" : "Add"}: ${b.title ?? "Untitled save"}`}
                      onClick={() => add(b)}
                    >
                      {done ? "Added" : "Add"}
                    </Button>
                  </li>
                );
              })}
              {more > 0 ? (
                <li className="py-2 text-center text-[12.5px] text-muted">
                  Showing the newest {found.items.length} of {found.total}. Search to find others.
                </li>
              ) : null}
            </ul>
          )}
        </div>
      ) : null}
      <div className="mt-5 flex justify-end">
        <Button variant="ghost" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
    <ConfirmDialog
      open={asking}
      title="Discard this save?"
      description="The link hasn’t been saved and what you added will be lost."
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      onConfirm={onClose}
      onClose={() => setAsking(false)}
    />
    </>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <h1 className="sr-only">Loading collection…</h1>
      <div className="skeleton h-5 w-28 rounded" />
      <div className="grid gap-5 md:grid-cols-[260px_1fr]">
        <div className="skeleton aspect-[4/3] rounded-3xl" />
        <div className="space-y-3 self-end">
          <div className="skeleton h-10 w-2/3 rounded-xl" />
          <div className="skeleton h-4 w-1/2 rounded" />
        </div>
      </div>
      <div className="skeleton h-40 rounded-3xl" />
    </div>
  );
}
