"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Bookmark, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { EmptyState, fieldBase, fieldClass } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { getJson, type ApiResult } from "@/lib/api";
import { FEED_CATEGORIES } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import { BookmarkCard } from "./bookmark-card";
import type { MenuItem } from "./menu";
import type { CollectionDTO, OwnerBookmarkDTO } from "./types";

type Sort = "newest" | "oldest" | "title" | "creator";
type Platform = "all" | "youtube" | "instagram";

type Page = { items: OwnerBookmarkDTO[]; total: number; nextCursor: string | null };

const PAGE = 24;
/** The most the endpoint returns at once. */
const MAX_PAGE = 60;

/** Loads the first `want` saves, over several requests if needed. */
async function loadFirst(path: string, want: number, signal: AbortSignal): Promise<ApiResult<Page>> {
  const items: OwnerBookmarkDTO[] = [];
  let cursor: string | null = null;
  for (;;) {
    const size = Math.min(MAX_PAGE, want - items.length);
    const r: ApiResult<Page> = await getJson<Page>(`${path}&limit=${size}${cursor ? `&cursor=${cursor}` : ""}`, signal);
    if (!r.ok) return r;
    items.push(...r.items);
    cursor = r.nextCursor;
    if (!cursor || items.length >= want) return { ok: true, items, total: r.total, nextCursor: cursor };
  }
}

/** Filterable, paginated grid of the owner's saves (optionally scoped to one collection). */
export function SavesGrid({
  collections,
  collectionId,
  version = 0,
  onMutate,
  extraItems,
  empty,
}: {
  /** null while they are loading. */
  collections: CollectionDTO[] | null;
  collectionId?: string;
  /** Bump to refetch. */
  version?: number;
  /** Called after an edit/removal/log so parents can refresh stats/counts. */
  onMutate?: () => void;
  extraItems?: (b: OwnerBookmarkDTO, helpers: { drop: () => void }) => MenuItem[];
  empty?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState("");
  const [platform, setPlatform] = useState<Platform>("all");
  const [colFilter, setColFilter] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  /** `key` is the filter combination the items belong to. */
  const [data, setData] = useState<(Page & { key: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const moreRequest = useRef<AbortController | null>(null);
  const loaded = useRef({ key: "", count: 0 });
  const rootId = useId();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const key = (() => {
    const sp = new URLSearchParams();
    if (debouncedQ) sp.set("q", debouncedQ);
    if (category) sp.set("category", category);
    if (platform !== "all") sp.set("platform", platform);
    const col = collectionId ?? colFilter;
    if (col) sp.set("collectionId", col);
    sp.set("sort", sort);
    return `/api/bookmarks?${sp}`;
  })();
  const token = `${key}#${version}#${attempt}`;
  const busy = settled !== token;

  useEffect(() => {
    const ctrl = new AbortController();
    // A refresh after an edit keeps every page the user has opened.
    const want = loaded.current.key === key ? Math.max(PAGE, loaded.current.count) : PAGE;
    loadFirst(key, want, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        loaded.current = { key, count: r.items.length };
        setData({ key, items: r.items, total: r.total, nextCursor: r.nextCursor });
        setError(null);
      } else setError(r.error.message);
      setMoreError(null);
      setSettled(token);
    });
    return () => {
      ctrl.abort();
      moreRequest.current?.abort();
    };
  }, [key, token]);

  async function more() {
    if (!data?.nextCursor || busy || loadingMore) return;
    const ctrl = new AbortController();
    moreRequest.current = ctrl;
    setLoadingMore(true);
    setMoreError(null);
    const r = await getJson<Page>(`${key}&limit=${PAGE}&cursor=${data.nextCursor}`, ctrl.signal);
    setLoadingMore(false);
    if (ctrl.signal.aborted) return;
    if (!r.ok) return setMoreError(r.error.message);
    const have = new Set(data.items.map((x) => x.bookmarkId));
    const items = [...data.items, ...r.items.filter((x) => !have.has(x.bookmarkId))];
    loaded.current = { key, count: items.length };
    setData({ key, items, total: r.total, nextCursor: r.nextCursor });
  }

  /** The card that had focus may be gone; don't send keyboard users back to the top of the page. */
  const keepFocus = () =>
    setTimeout(() => {
      if (document.activeElement === document.body) document.getElementById(rootId)?.focus({ preventScroll: true });
    }, 50);

  const update = (b: OwnerBookmarkDTO) => {
    setData((d) => {
      if (!d) return d;
      // Drop from a collection-scoped grid when it's no longer in that collection.
      if (collectionId && !b.collectionIds.includes(collectionId)) {
        return { ...d, items: d.items.filter((x) => x.bookmarkId !== b.bookmarkId), total: d.total - 1 };
      }
      return { ...d, items: d.items.map((x) => (x.bookmarkId === b.bookmarkId ? b : x)) };
    });
    onMutate?.();
    keepFocus();
  };
  const drop = (id: string) => {
    setData((d) => (d ? { ...d, items: d.items.filter((x) => x.bookmarkId !== id), total: d.total - 1 } : d));
    onMutate?.();
    keepFocus();
  };

  const filtered = Boolean(debouncedQ || category || platform !== "all" || colFilter);

  const clearFilters = () => {
    setQ("");
    setDebouncedQ("");
    setCategory("");
    setPlatform("all");
    setColFilter("");
  };

  const failed = error !== null && !busy;
  // Results for other filters stay up (dimmed) while new ones load, but never under an error.
  const shown = data && (data.key === key || !failed) ? data : null;
  const stale = shown !== null && shown.key !== key;

  return (
    <div id={rootId} tabIndex={-1} className="outline-none">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-[1_1_16rem]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search titles, creators, notes, tags"
            aria-label="Search saves"
            maxLength={120}
            className={cn(fieldClass, "h-10 pl-10")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<Platform>
            size="sm"
            value={platform}
            onChange={setPlatform}
            ariaLabel="Platform"
            options={[
              { value: "all", label: "All" },
              { value: "youtube", label: "YouTube" },
              { value: "instagram", label: "Instagram" },
            ]}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={cn(fieldBase, "h-9 max-w-full pr-8")}>
            <option value="">All categories</option>
            {FEED_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.short}
              </option>
            ))}
            <option value="none">No category</option>
          </select>
          {!collectionId && collections?.length ? (
            <select value={colFilter} onChange={(e) => setColFilter(e.target.value)} aria-label="Collection" className={cn(fieldBase, "h-9 max-w-44 pr-8")}>
              <option value="">All collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className={cn(fieldBase, "h-9 max-w-full pr-8")}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
            <option value="creator">Creator A–Z</option>
          </select>
        </div>
      </div>

      {failed ? (
        <LoadError
          className={shown ? "mb-4" : undefined}
          title={shown ? "Couldn’t refresh your saves" : "Couldn’t load your saves"}
          message={error}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}
      {!shown ? (
        failed ? null : (
          <div aria-busy="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-72 rounded-2xl" />
            ))}
          </div>
        )
      ) : shown.items.length === 0 && stale ? (
        <div aria-busy="true" className="skeleton h-72 rounded-2xl" />
      ) : shown.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<Search className="size-5" />}
            title="Nothing matches"
            description="Try a different search or clear the filters."
            action={
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          (empty ?? (
            <EmptyState icon={<Bookmark className="size-5" />} title="No saves yet" description="Paste a Reel or YouTube link above to start your feed." />
          ))
        )
      ) : (
        <>
          <p className="mb-3 text-[12.5px] text-muted" aria-live="polite">
            {shown.total} save{shown.total === 1 ? "" : "s"}
          </p>
          <div aria-busy={stale || undefined} className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", stale && "opacity-60")}>
            {shown.items.map((b) => (
              <BookmarkCard
                key={b.bookmarkId}
                bookmark={b}
                collections={collections}
                onChange={update}
                onRemoved={drop}
                onLogged={onMutate}
                extraItems={extraItems?.(b, { drop: () => drop(b.bookmarkId) })}
              />
            ))}
          </div>
          {moreError ? (
            <LoadError className="mt-6" title="Couldn’t load more saves" message={moreError} onRetry={more} />
          ) : shown.nextCursor ? (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" loading={loadingMore} disabled={busy} onClick={more}>
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
