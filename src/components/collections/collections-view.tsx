"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, EyeOff, FolderHeart, Plus } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { SignedOutPrompt } from "@/components/feed/feed-parts";
import { useCollections } from "@/components/feed/client";
import type { CollectionDTO } from "@/components/feed/types";
import { Button, LinkButton } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Card } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { postJson } from "@/lib/api";
import { SUGGESTED_COLLECTIONS, categoryMeta } from "@/lib/feed-categories";
import { cn } from "@/lib/utils";
import { CollectionCover } from "./cover";
import { CollectionFormDialog } from "./collection-form";
import { VisibilityBadge } from "./visibility";

const DESCRIPTION = "Group your saved reels into themes. Everything starts private — you choose what to share.";

function TilesSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="skeleton h-64 rounded-3xl" />
      ))}
    </div>
  );
}

export function CollectionsView() {
  const me = useMe();
  const [attempt, setAttempt] = useState(0);
  if (me.loading || !me.data) {
    return (
      <>
        <PageHeader title="Collections" description={DESCRIPTION} />
        {me.loading ? (
          <TilesSkeleton />
        ) : (
          <LoadError title="Couldn’t check your account" message="Check your connection and try again." onRetry={me.refresh} />
        )}
      </>
    );
  }
  if (!me.data.user) {
    return (
      <>
        <PageHeader title="Collections" description="Group your saved reels into themes — private, unlisted or public." />
        <SignedOutPrompt
          next="/app/collections"
          title="Collections need an account"
          body="Create themed folders of Reels and YouTube videos, add notes and decide exactly who can see each one."
        />
      </>
    );
  }
  return <SignedInCollections key={attempt} onRetry={() => setAttempt((n) => n + 1)} />;
}

/** Retrying remounts, so the skeletons show again while it loads. */
function SignedInCollections({ onRetry }: { onRetry: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { collections, error, refresh } = useCollections(true);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Collections"
        description={DESCRIPTION}
        actions={
          <>
            <LinkButton href="/app/feed" variant="secondary">
              My Feed
            </LinkButton>
            <Button leading={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              New collection
            </Button>
          </>
        }
      />

      {error ? (
        <LoadError title="Couldn’t load your collections" message={error} onRetry={onRetry} />
      ) : collections === null ? (
        <TilesSkeleton />
      ) : collections.length === 0 ? (
        <SuggestedOnboarding onCreated={refresh} onCustom={() => setCreating(true)} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <CollectionTile key={c.id} c={c} />
          ))}
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-line-strong text-[13.5px] font-medium text-muted transition hover:border-sage hover:bg-surface hover:text-ink"
          >
            <Plus className="size-5" /> New collection
          </button>
        </div>
      )}

      <CollectionFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(c) => {
          setCreating(false);
          toast("Collection created");
          router.push(`/app/collections/${c.id}`);
        }}
      />
    </>
  );
}

function CollectionTile({ c }: { c: CollectionDTO }) {
  const cat = categoryMeta(c.defaultCategory);
  return (
    <Link
      href={`/app/collections/${c.id}`}
      className="group overflow-hidden rounded-3xl border border-line bg-surface shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <CollectionCover name={c.name} coverUrl={c.coverUrl} coverStyle={c.coverStyle} className="aspect-[16/10]" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-1 text-[15.5px] font-semibold text-ink">{c.name}</h2>
          <VisibilityBadge visibility={c.visibility} className="shrink-0" />
        </div>
        {c.description ? <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">{c.description}</p> : null}
        <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
          <span className="tabular-nums">
            {c.itemCount} reel{c.itemCount === 1 ? "" : "s"}
          </span>
          {cat ? (
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full" style={{ background: cat.color }} />
              {cat.short}
            </span>
          ) : null}
          {c.hiddenCount ? (
            <span className="inline-flex items-center gap-1">
              <EyeOff className="size-3" /> {c.hiddenCount} hidden
            </span>
          ) : null}
        </p>
      </div>
    </Link>
  );
}

function SuggestedOnboarding({ onCreated, onCustom }: { onCreated: () => void; onCustom: () => void }) {
  const toast = useToast();
  const [picked, setPicked] = useState<string[]>(SUGGESTED_COLLECTIONS.slice(0, 3).map((s) => s.name));
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const r = await postJson<{ collections: CollectionDTO[] }>("/api/collections/suggested", { names: picked });
    if (!r.ok) {
      setBusy(false);
      return toast(r.error.message, "error");
    }
    // Stay busy until the new list replaces this card, so nothing is created twice.
    toast(`${r.collections.length} collection${r.collections.length === 1 ? "" : "s"} created`);
    onCreated();
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
          <FolderHeart className="size-5" />
        </span>
        <div>
          <h2 className="font-display text-[28px] leading-tight">Start with a few collections</h2>
          <p className="mt-1 max-w-xl text-[13.5px] leading-relaxed text-muted">
            Pick any that fit — they’re created private and you can rename, share or delete them later.
          </p>
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {SUGGESTED_COLLECTIONS.map((s) => {
          const on = picked.includes(s.name);
          const cat = categoryMeta(s.category);
          return (
            <button
              key={s.name}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked((p) => (on ? p.filter((x) => x !== s.name) : [...p, s.name]))}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition",
                on ? "border-primary bg-accent/40" : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border",
                  on ? "border-primary bg-primary text-[#fbfaf5]" : "border-line-strong",
                )}
              >
                {on ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium text-ink">{s.name}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{s.description}</span>
                {cat ? (
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] text-faint">
                    <span className="size-1.5 rounded-full" style={{ background: cat.color }} /> Default: {cat.short}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCustom}>
          Create my own instead
        </Button>
        <Button loading={busy} disabled={!picked.length} onClick={create}>
          Create {picked.length || ""} collection{picked.length === 1 ? "" : "s"}
        </Button>
      </div>
    </Card>
  );
}
