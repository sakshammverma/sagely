"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Bookmark, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, fieldClass } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { getJson } from "@/lib/api";
import { FEED_CATEGORIES } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import { BookmarkCard } from "./bookmark-card";
import type { MenuItem } from "./menu";
import type { CollectionDTO, OwnerBookmarkDTO } from "./types";

type Sort = "newest" | "oldest" | "title" | "creator";
type Platform = "all" | "youtube" | "instagram";

type Page = { items: OwnerBookmarkDTO[]; total: number; nextCursor: string | null };

/** Filterable, paginated grid of the owner's saves (optionally scoped to one collection). */
export function SavesGrid({
  collections,
  collectionId,
  version = 0,
  onMutate,
  extraItems,
  empty,
}: {
  collections: CollectionDTO[];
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
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const query = (cursor?: string) => {
    const sp = new URLSearchParams();
    if (debouncedQ) sp.set("q", debouncedQ);
    if (category) sp.set("category", category);
    if (platform !== "all") sp.set("platform", platform);
    const col = collectionId ?? colFilter;
    if (col) sp.set("collectionId", col);
    sp.set("sort", sort);
    if (cursor) sp.set("cursor", cursor);
    return `/api/bookmarks?${sp}`;
  };
  const key = query();

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<Page>(key, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setData({ items: r.items, total: r.total, nextCursor: r.nextCursor });
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [key, version]);

  async function more() {
    if (!data?.nextCursor) return;
    setLoadingMore(true);
    const r = await getJson<Page>(query(data.nextCursor));
    setLoadingMore(false);
    if (r.ok) setData({ items: [...data.items, ...r.items], total: r.total, nextCursor: r.nextCursor });
  }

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
  };
  const drop = (id: string) => {
    setData((d) => (d ? { ...d, items: d.items.filter((x) => x.bookmarkId !== id), total: d.total - 1 } : d));
    onMutate?.();
  };

  const filtered = Boolean(debouncedQ || category || platform !== "all" || colFilter);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search titles, creators, notes, tags"
            aria-label="Search saves"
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
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={cn(fieldClass, "h-9 w-auto pr-8 text-[13px]")}>
            <option value="">All categories</option>
            {FEED_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.short}
              </option>
            ))}
            <option value="none">No category</option>
          </select>
          {!collectionId && collections.length ? (
            <select value={colFilter} onChange={(e) => setColFilter(e.target.value)} aria-label="Collection" className={cn(fieldClass, "h-9 w-auto max-w-44 pr-8 text-[13px]")}>
              <option value="">All collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className={cn(fieldClass, "h-9 w-auto pr-8 text-[13px]")}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
            <option value="creator">Creator A–Z</option>
          </select>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-danger/20 bg-danger-soft/60 px-3 py-2 text-[13px] text-danger">{error}</p>
      ) : !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-72 rounded-2xl" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={<Search className="size-5" />} title="Nothing matches" description="Try a different search or clear the filters." />
        ) : (
          (empty ?? (
            <EmptyState icon={<Bookmark className="size-5" />} title="No saves yet" description="Paste a Reel or YouTube link above to start your feed." />
          ))
        )
      ) : (
        <>
          <p className="mb-3 text-[12.5px] text-muted">
            {data.total} save{data.total === 1 ? "" : "s"}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((b) => (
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
          {data.nextCursor ? (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" loading={loadingMore} onClick={more}>
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
