import Link from "next/link";
import { Flame, Search, Sparkles, Users } from "lucide-react";
import { CollectionCard } from "@/components/profile/collection-card";
import { SaveToMine } from "@/components/profile/save-to-mine";
import { ChipPending } from "./chip-pending";
import { Avatar } from "@/components/social/avatar";
import { ReelCard } from "@/components/social/reel-card";
import { EmptyState } from "@/components/ui/primitives";
import { FEED_CATEGORIES, categoryMeta, type FeedCategoryKey } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import {
  categoryCounts,
  followingReels,
  peopleToDiscover,
  recentPublicCollections,
  recentPublicReels,
  searchAll,
  trendingCollections,
  trendingReels,
  type AttributedReel,
  type PersonDTO,
} from "@/server/social/explore";

/**
 * Explore — shared by the public /explore page and in-app /app/explore.
 * Everything shown is public and from discoverable profiles; trending numbers
 * are real counts from the last 7 days.
 */
export async function ExploreView({
  viewerId,
  q,
  category,
  basePath,
  inApp,
}: {
  viewerId: string | null;
  q: string;
  category: FeedCategoryKey | null;
  basePath: string;
  inApp?: boolean;
}) {
  const counts = await categoryCounts(viewerId);
  return (
    <div className="space-y-10">
      <header className="space-y-5">
        <div>
          <h1 className="font-display text-[38px] leading-[1.05] tracking-tight text-ink sm:text-[46px]">Explore</h1>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-muted">
            Public collections and saves from people curating the internet. Videos open on the original platform,
            credited to their creators.
          </p>
        </div>
        <form action={basePath} method="get" role="search" className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            key={q}
            type="search"
            enterKeyHint="search"
            name="q"
            defaultValue={q}
            minLength={2}
            maxLength={80}
            placeholder="Search people, collections, reels or creators"
            aria-label="Search Explore"
            className="h-11 w-full rounded-2xl border border-line bg-surface pl-10 pr-4 text-[14px] text-ink shadow-soft placeholder:text-faint focus:border-sage focus:outline-none focus:ring-4 focus:ring-accent/70"
          />
        </form>
        <nav aria-label="Categories" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <CategoryChip href={basePath} active={Boolean(q) || !category} label="All" />
          {FEED_CATEGORIES.map((c) => (
            <CategoryChip
              key={c.key}
              href={`${basePath}?category=${c.key}`}
              active={!q && category === c.key}
              label={c.short}
              color={c.color}
              count={counts[c.key]}
            />
          ))}
        </nav>
      </header>

      {q.length >= 2 ? (
        <SearchResults q={q} viewerId={viewerId} />
      ) : q ? (
        <div className="rounded-2xl border border-dashed border-line-strong">
          <EmptyState
            icon={<Search className="size-5" />}
            title="Search needs at least 2 characters"
            description={`Add a little more to “${q}”, or choose a category above.`}
          />
        </div>
      ) : category ? (
        <CategorySection category={category} viewerId={viewerId} />
      ) : (
        <Discover viewerId={viewerId} inApp={inApp} />
      )}
    </div>
  );
}

async function Discover({ viewerId, inApp }: { viewerId: string | null; inApp?: boolean }) {
  const [following, tCollections, tReels, recentCollections, recentReels, people] = await Promise.all([
    inApp && viewerId ? followingReels(viewerId, 8) : Promise.resolve([] as AttributedReel[]),
    trendingCollections(viewerId, 6),
    trendingReels(viewerId, 8),
    recentPublicCollections(viewerId, 6),
    recentPublicReels(viewerId, null, 8),
    peopleToDiscover(viewerId, 6),
  ]);
  const nothing = !tCollections.length && !tReels.length && !recentCollections.length && !recentReels.length && !people.length;

  if (nothing) {
    return (
      <div className="rounded-3xl border border-dashed border-line-strong">
        <EmptyState
          icon={<Sparkles className="size-5" />}
          title="Explore is just getting started"
          description="Nobody has made a collection public yet. When people share collections, they’ll show up here — we never fill this page with made-up content."
        />
      </div>
    );
  }

  return (
    <>
      {inApp && viewerId ? (
        <Section title="From people you follow" icon={<Users className="size-4" />}>
          {following.length ? (
            <ReelGrid reels={following} />
          ) : (
            <p className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13.5px] text-muted">
              {people.length ? "Follow people below" : "Follow people"} to see their newest public saves here.
            </p>
          )}
        </Section>
      ) : null}

      {tCollections.length ? (
        <Section title="Trending collections" icon={<Flame className="size-4" />} note="Ranked by real views in the last 7 days">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tCollections.map((c) => (
              <CollectionCard key={c.id} collection={c} showOwner stat={`${c.views7d} ${c.views7d === 1 ? "view" : "views"} this week`} />
            ))}
          </div>
        </Section>
      ) : null}

      {tReels.length ? (
        <Section title="Saved by many this week" icon={<Flame className="size-4" />} note="Distinct people who saved it publicly in the last 7 days">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tReels.map((r) => (
              <ReelCard
                key={r.reelId}
                reel={r}
                showNote={false}
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="whitespace-nowrap text-[12px] font-medium text-primary">Saved by {r.savers7d} people</span>
                    <SaveToMine url={r.url} />
                  </div>
                }
              />
            ))}
          </div>
        </Section>
      ) : null}

      {recentCollections.length && tCollections.length < 4 ? (
        <Section
          title="Recently made public"
          note={tCollections.length ? undefined : "Not enough activity yet to rank anything as trending — here’s what’s newest."}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recentCollections.map((c) => (
              <CollectionCard key={c.id} collection={c} showOwner />
            ))}
          </div>
        </Section>
      ) : null}

      {recentReels.length ? (
        <Section title="Fresh public saves">
          <ReelGrid reels={recentReels} />
        </Section>
      ) : null}

      {people.length ? (
        <Section title="People with public collections" icon={<Users className="size-4" />}>
          <PeopleGrid people={people} />
        </Section>
      ) : null}

      <p className="text-center text-[12px] text-faint">
        Only public content from people who chose to be discoverable appears here. Counts are real activity, never estimates.
      </p>
    </>
  );
}

async function CategorySection({ category, viewerId }: { category: FeedCategoryKey; viewerId: string | null }) {
  const reels = await recentPublicReels(viewerId, category, 24);
  const meta = categoryMeta(category)!;
  return (
    <Section title={meta.label}>
      {reels.length ? (
        <ReelGrid reels={reels} />
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong">
          <EmptyState as="h3" title={`No public saves in ${meta.short} yet`} description="Be the first: save a reel into a public collection with this category." />
        </div>
      )}
    </Section>
  );
}

async function SearchResults({ q, viewerId }: { q: string; viewerId: string | null }) {
  const { people, collections, reels } = await searchAll(q, viewerId);
  if (!people.length && !collections.length && !reels.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong">
        <EmptyState
          icon={<Search className="size-5" />}
          title={`No public results for “${q}”`}
          description="Search covers discoverable people, public collections and the reels inside them."
        />
      </div>
    );
  }
  return (
    <>
      {people.length ? (
        <Section title="People">
          <PeopleGrid people={people} />
        </Section>
      ) : null}
      {collections.length ? (
        <Section title="Collections">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((c) => (
              <CollectionCard key={c.id} collection={c} showOwner />
            ))}
          </div>
        </Section>
      ) : null}
      {reels.length ? (
        <Section title="Saves">
          <ReelGrid reels={reels} />
        </Section>
      ) : null}
    </>
  );
}

/* ── pieces ─────────────────────────────────────────────── */

function ReelGrid({ reels }: { reels: AttributedReel[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {reels.map((r) => (
        <ReelCard
          key={r.bookmarkId}
          reel={r}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              {r.savedBy ? (
                <Link href={`/u/${r.savedBy.username}`} className="max-w-full truncate py-1 text-[12px] text-muted hover:text-ink">
                  Saved by @{r.savedBy.username}
                </Link>
              ) : (
                <span />
              )}
              <SaveToMine url={r.url} />
            </div>
          }
        />
      ))}
    </div>
  );
}

function PeopleGrid({ people }: { people: PersonDTO[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {people.map((p) => (
        <Link
          key={p.username}
          href={`/u/${p.username}`}
          className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-soft transition hover:border-line-strong"
        >
          <Avatar src={p.avatarUrl} name={p.displayName} size={44} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium text-ink">{p.displayName}</span>
            <span className="block truncate text-[12.5px] text-muted">
              @{p.username} · {p.publicCollections} {p.publicCollections === 1 ? "collection" : "collections"}
              {p.followers ? ` · ${p.followers} ${p.followers === 1 ? "follower" : "followers"}` : ""}
            </span>
            {p.bio ? <span className="mt-0.5 line-clamp-1 text-[12.5px] text-ink-soft">{p.bio}</span> : null}
          </span>
        </Link>
      ))}
    </div>
  );
}

function Section({ title, icon, note, children }: { title: string; icon?: React.ReactNode; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
          {icon}
          {title}
        </h2>
        {note ? <p className="mt-1 text-[12.5px] text-faint">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function CategoryChip({
  href,
  active,
  label,
  color,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  color?: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition",
        active ? "border-primary bg-primary text-[#fbfaf5]" : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
      )}
    >
      {color ? <span className="size-1.5 rounded-full" style={{ background: active ? "#fbfaf5" : color }} /> : null}
      {label}
      {count ? <span className={cn("tabular-nums", active ? "text-[#fbfaf5]/75" : "text-faint")}>{count}</span> : null}
      <ChipPending />
    </Link>
  );
}

export function ExploreSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="skeleton h-12 w-48 rounded-xl" />
      <div className="skeleton h-11 max-w-xl rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-56 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
