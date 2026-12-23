import Link from "next/link";
import { EyeOff, Link2, Lock } from "lucide-react";
import { Avatar } from "@/components/social/avatar";
import { ReelCard } from "@/components/social/reel-card";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";
import type { CollectionPage } from "@/server/social/profiles";
import { ProfileMenu } from "./profile-menu";
import { SaveToMine } from "./save-to-mine";
import { themeOf } from "./themes";
import { ViewBeacon } from "./view-beacon";

export function CollectionView({
  page,
  signedIn,
  sharePath,
  unlisted,
}: {
  page: CollectionPage;
  signedIn: boolean;
  sharePath: string;
  /** Rendered through a private share link (not listed or searchable). */
  unlisted?: boolean;
}) {
  const { collection: c, items, isOwner } = page;
  const t = themeOf(c.coverStyle);
  return (
    <div className="space-y-8">
      {/* Only public collections count toward trending; unlisted links are never tracked. */}
      {!isOwner && c.visibility === "public" && !unlisted ? (
        <ViewBeacon kind="collection_view" username={c.owner.username} collectionId={c.id} />
      ) : null}

      {isOwner ? (
        <div className="flex items-start gap-3 rounded-2xl border border-line bg-cream/60 px-4 py-3 text-[13.5px] text-ink-soft">
          {unlisted ? <Link2 className="mt-0.5 size-4 shrink-0" /> : <Lock className="mt-0.5 size-4 shrink-0" />}
          <p>
            {unlisted
              ? "Unlisted: anyone with this link can view it, but it won’t appear on your profile, in Explore or in search."
              : "This is how visitors see your public collection."}{" "}
            Hidden saves never appear here.{" "}
            <Link href="/app/collections" className="font-medium text-primary underline underline-offset-2">
              Manage
            </Link>
          </p>
        </div>
      ) : null}

      <header className="overflow-hidden rounded-3xl border border-line bg-surface shadow-soft">
        <div className="h-24 sm:h-32" style={{ background: t.cover }} />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-6 flex items-end justify-between gap-3">
            <Link
              href={`/u/${c.owner.username}`}
              className="flex min-w-0 items-center gap-2.5 rounded-full border border-line bg-surface py-1 pl-1 pr-3.5 shadow-soft hover:border-line-strong"
            >
              <Avatar src={c.owner.avatarUrl} name={c.owner.displayName} size={36} />
              <span className="min-w-0 text-[13px]">
                <span className="block truncate font-medium leading-tight text-ink">{c.owner.displayName}</span>
                <span className="block truncate leading-tight text-muted">@{c.owner.username}</span>
              </span>
            </Link>
            <ProfileMenu
              username={c.owner.username}
              displayName={c.name}
              signedIn={signedIn}
              isOwner={isOwner}
              sharePath={sharePath}
              reportType="collection"
              reportTargetId={c.id}
            />
          </div>
          <h1 className="mt-4 font-display text-[34px] leading-tight tracking-tight text-ink [overflow-wrap:anywhere] sm:text-[42px]">{c.name}</h1>
          {c.description ? <p className="mt-2 max-w-2xl break-words text-[15px] leading-relaxed text-ink-soft">{c.description}</p> : null}
          <p className="mt-3 text-[13px] text-muted">
            {items.length} {items.length === 1 ? "save" : "saves"}
            {unlisted ? (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-cream px-2 py-0.5 text-[11.5px]">
                <EyeOff className="size-3" /> Unlisted
              </span>
            ) : null}
          </p>
        </div>
      </header>

      {items.length ? (
        <section>
          <h2 className="sr-only">Saves</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((r) => (
              <ReelCard key={r.bookmarkId} reel={r} footer={isOwner ? null : <SaveToMine url={r.url} />} />
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong">
          <EmptyState
            title="Nothing here yet"
            description={isOwner ? "Add saves to this collection from My Feed." : "This collection is empty for now."}
            action={
              isOwner ? (
                <LinkButton href="/app/feed" variant="secondary" size="sm">
                  Open My Feed
                </LinkButton>
              ) : undefined
            }
          />
        </div>
      )}
    </div>
  );
}

export function CollectionSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="skeleton h-64 rounded-3xl" />
      <div className="grid gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-72 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
