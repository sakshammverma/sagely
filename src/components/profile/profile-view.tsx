import Link from "next/link";
import { CalendarRange, Lock, Pencil, Sparkles } from "lucide-react";
import { Avatar } from "@/components/social/avatar";
import { ReelCard } from "@/components/social/reel-card";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";
import { categoryMeta } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";
import type { CollectionSummary, PublicProfile, RecapSummary } from "@/server/social/profiles";
import { CollectionCard } from "./collection-card";
import { FollowControl } from "./follow-button";
import { ProfileMenu } from "./profile-menu";
import { SaveToMine } from "./save-to-mine";
import { themeOf } from "./themes";
import { ViewBeacon } from "./view-beacon";

export function ProfileView({
  profile: p,
  collections,
  featured,
  featuredReels,
  recent,
  recaps,
  signedIn,
}: {
  profile: PublicProfile;
  collections: CollectionSummary[];
  featured: CollectionSummary | null;
  featuredReels: ReelDTO[];
  recent: ReelDTO[];
  recaps: RecapSummary[];
  signedIn: boolean;
}) {
  const t = themeOf(p.theme);
  const others = collections.filter((c) => c.id !== featured?.id);
  return (
    <div className="space-y-10">
      {p.isOwner ? null : <ViewBeacon kind="profile_view" username={p.username} />}

      {p.isOwner && p.isPrivate ? (
        <div className="flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-[13.5px] text-warn">
          <Lock className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Only you can see this.</strong> Your profile is private, so visitors get a “not found” page and
            nothing appears in Explore or search.{" "}
            <Link href="/app/profile#privacy" className="font-medium underline underline-offset-2">
              Change privacy
            </Link>
          </p>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="h-36 sm:h-48" style={{ background: t.cover }}>
          {p.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.coverUrl} alt="" className="size-full object-cover" />
          ) : null}
        </div>
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-14">
            <Avatar src={p.avatarUrl} name={p.displayName} size={104} className="border-4 border-surface shadow-soft" />
            <div className="flex items-center gap-2 pb-1">
              {p.isOwner ? (
                <LinkButton href="/app/profile" variant="secondary" size="sm" leading={<Pencil className="size-3.5" />}>
                  Edit profile
                </LinkButton>
              ) : null}
              <ProfileMenu
                username={p.username}
                displayName={p.displayName}
                signedIn={signedIn}
                isOwner={p.isOwner}
                sharePath={`/u/${p.username}`}
              />
            </div>
          </div>
          <h1 className="mt-4 font-display text-[36px] leading-tight tracking-tight text-ink [overflow-wrap:anywhere] sm:text-[42px]">{p.displayName}</h1>
          <p className="text-[14px] text-muted">@{p.username}</p>
          {p.bio ? <p className="mt-3 max-w-2xl whitespace-pre-line break-words text-[15px] leading-relaxed text-ink-soft">{p.bio}</p> : null}
          {p.interests.length ? (
            <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Interests">
              {p.interests.map((k) => {
                const c = categoryMeta(k);
                return c ? (
                  <li key={k}>
                    <Link
                      href={`/explore?category=${k}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-[12px] font-medium text-ink-soft hover:border-line-strong"
                    >
                      <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                      {c.label}
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          ) : null}
          <div className="mt-5">
            <FollowControl
              username={p.username}
              initialFollowing={p.viewerFollows}
              initialFollowers={p.followers}
              following={p.following}
              signedIn={signedIn}
              isOwner={p.isOwner}
            />
          </div>
        </div>
      </section>

      {featured || featuredReels.length ? (
        <section>
          <SectionTitle icon={<Sparkles className="size-4" />} title="Featured" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured ? <CollectionCard collection={featured} className="sm:col-span-2 lg:col-span-1" /> : null}
            {featuredReels.map((r) => (
              <ReelCard key={r.bookmarkId} reel={r} footer={p.isOwner ? null : <SaveToMine url={r.url} />} />
            ))}
          </div>
        </section>
      ) : null}

      {/* A lone featured collection is already shown above. */}
      {others.length || !featured ? (
        <section>
          <SectionTitle title={featured ? "More collections" : "Collections"} count={others.length} />
          {others.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((c) => (
                <CollectionCard key={c.id} collection={c} />
              ))}
            </div>
          ) : (
            <EmptyCard
              text={p.isOwner ? "Make a collection public to show it here." : "No public collections yet."}
              action={p.isOwner ? { href: "/app/collections", label: "Manage collections" } : undefined}
            />
          )}
        </section>
      ) : null}

      {recaps.length ? (
        <section>
          <SectionTitle icon={<CalendarRange className="size-4" />} title="Weekly recaps" />
          <div className="flex flex-wrap gap-2">
            {recaps.map((r) => (
              <Link
                key={r.id}
                href={`/r/${r.id}`}
                className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-ink-soft hover:border-line-strong hover:text-ink"
              >
                Week of {formatWeek(r.weekStart)}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <SectionTitle title="Recent saves" />
        {recent.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((r) => (
              <ReelCard key={r.bookmarkId} reel={r} footer={p.isOwner ? null : <SaveToMine url={r.url} />} />
            ))}
          </div>
        ) : (
          <EmptyCard text="Saves inside public collections appear here." />
        )}
      </section>
    </div>
  );
}

function SectionTitle({ title, count, icon }: { title: string; count?: number; icon?: React.ReactNode }) {
  return (
    <h2 className="mb-4 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
      {icon}
      {title}
      {typeof count === "number" && count > 0 ? <span className="font-normal text-faint">{count}</span> : null}
    </h2>
  );
}

function EmptyCard({ text, action }: { text: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong">
      <EmptyState
        as="h3"
        title={text}
        className="py-10"
        action={
          action ? (
            <LinkButton href={action.href} variant="secondary" size="sm">
              {action.label}
            </LinkButton>
          ) : undefined
        }
      />
    </div>
  );
}

export function formatWeek(weekStart: string) {
  const d = new Date(`${weekStart}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="skeleton h-80 rounded-3xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="skeleton h-56 rounded-2xl" />
        <div className="skeleton h-56 rounded-2xl" />
        <div className="skeleton h-56 rounded-2xl" />
      </div>
    </div>
  );
}
