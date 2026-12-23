"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { BookmarkPlus, ExternalLink, LayoutGrid, Library, List, Plus, Quote, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button, LinkButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChipGroup, Dialog, Segmented } from "@/components/ui/interactive";
import { Badge, Card, EmptyState, Input, Label, Skeleton, Textarea } from "@/components/ui/primitives";
import { SourceIcon, TargetIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useWorkspace, workspace } from "@/lib/store";
import type { SavedCreation, SourcePlatform } from "@/lib/types";
import { formatRelative } from "@/lib/utils";
import { SourceThumb } from "./source-thumb";
import { useWorkspacePending } from "./use-workspace-pending";

type Tab = "creations" | "inspiration";
type SourceFilter = "all" | SourcePlatform;
type OutputFilter = "all" | "linkedin" | "x";

export function LibraryView() {
  const ws = useWorkspace();
  const [tab, setTab] = useState<Tab>("creations");

  return (
    <>
      <PageHeader
        title="Post Library"
        description="Every repurposed video, its transcript and all post variations — searchable and ready to reuse."
        actions={
          <LinkButton href="/app/create" leading={<Plus className="size-4" />}>
            New repurpose
          </LinkButton>
        }
      />
      <div className="mb-6">
        <Segmented
          value={tab}
          onChange={setTab}
          ariaLabel="Library section"
          options={[
            { value: "creations", label: <>Creations <Count n={ws.creations.length} /></> },
            { value: "inspiration", label: <>Inspiration <Count n={ws.inspirations.length} /></> },
          ]}
        />
      </div>
      {tab === "creations" ? <Creations /> : <Inspiration />}
    </>
  );
}

function Count({ n }: { n: number }) {
  return <span className="ml-0.5 rounded-full bg-cream px-1.5 text-[11px] tabular-nums text-muted">{n}</span>;
}

/* ── Creations ────────────────────────────────────────────── */

function matches(c: SavedCreation, q: string) {
  if (!q) return true;
  const hay = [
    c.title,
    c.sourceUrl ?? "",
    c.tags.map((t) => `#${t}`).join(" "),
    c.analysis?.mainTopic ?? "",
    c.analysis?.summary ?? "",
    c.transcript ?? "",
    ...c.result.linkedin.map((v) => `${v.hook} ${v.body} ${v.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}`),
    ...c.result.x.map((v) => v.posts.join(" ")),
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

function Creations() {
  const ws = useWorkspace();
  const pending = useWorkspacePending();
  const [q, setQ] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [output, setOutput] = useState<OutputFilter>("all");
  const [tag, setTag] = useState<string>("all");
  const [view, setView] = useState<"grid" | "list">("grid");

  const allTags = useMemo(() => Array.from(new Set(ws.creations.flatMap((c) => c.tags))).sort(), [ws.creations]);

  const filtered = useMemo(
    () =>
      ws.creations.filter(
        (c) =>
          matches(c, q.trim()) &&
          (source === "all" || c.sourcePlatform === source) &&
          (output === "all" || (output === "linkedin" ? c.result.linkedin.length > 0 : c.result.x.length > 0)) &&
          (tag === "all" || c.tags.includes(tag)),
      ),
    [ws.creations, q, source, output, tag],
  );

  if (pending && ws.creations.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-64 rounded-[var(--radius-card)]" />
        ))}
      </div>
    );
  }

  if (ws.creations.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Library className="size-5" />}
          title="Your library is empty"
          description="Every video you repurpose is saved here automatically — the source, transcript, AI analysis and every post variation."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <LinkButton href="/app/create">Repurpose a video</LinkButton>
              <LinkButton href="/app/create?sample=founder" variant="secondary">
                Try a sample
              </LinkButton>
            </div>
          }
        />
      </Card>
    );
  }

  const clearFilters = () => {
    setQ("");
    setSource("all");
    setOutput("all");
    setTag("all");
  };

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search posts, topics, tags…"
            className="pl-10"
            aria-label="Search library"
          />
        </div>
        <div className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <Segmented
            size="sm"
            value={source}
            onChange={setSource}
            ariaLabel="Source"
            options={[
              { value: "all", label: "All sources" },
              { value: "youtube", label: "YouTube", icon: <SourceIcon platform="youtube" className="size-3.5" /> },
              { value: "instagram", label: "Instagram", icon: <SourceIcon platform="instagram" className="size-3.5" /> },
              { value: "unknown", label: "Text" },
            ]}
          />
          <Segmented
            size="sm"
            value={output}
            onChange={setOutput}
            ariaLabel="Output platform"
            options={[
              { value: "all", label: "All" },
              { value: "linkedin", label: "LinkedIn", icon: <TargetIcon platform="linkedin" className="size-3.5" /> },
              { value: "x", label: "X", icon: <TargetIcon platform="x" className="size-3" /> },
            ]}
          />
          <div className="hidden shrink-0 sm:block">
            <Segmented
              size="sm"
              value={view}
              onChange={setView}
              ariaLabel="View"
              options={[
                { value: "grid", label: <ViewIcon icon={<LayoutGrid className="size-3.5" />} name="Grid" />, hint: "Grid view" },
                { value: "list", label: <ViewIcon icon={<List className="size-3.5" />} name="List" />, hint: "List view" },
              ]}
            />
          </div>
        </div>
      </div>

      {allTags.length ? (
        <ChipGroup
          className="mb-5"
          ariaLabel="Filter by tag"
          value={tag}
          onChange={setTag}
          options={[{ value: "all", label: "All tags" }, ...allTags.map((t) => ({ value: t, label: `#${t}` }))]}
        />
      ) : null}

      <p role="status" className="sr-only">
        {filtered.length === 1 ? "1 creation" : `${filtered.length} creations`}
      </p>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search className="size-5" />}
            title="No matches"
            description="Try a different search or clear the filters."
            action={
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : view === "grid" ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c, i) => (
            <li key={c.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <CreationCard c={c} />
            </li>
          ))}
        </ul>
      ) : (
        <Card className="divide-y divide-line/70 overflow-hidden">
          {filtered.map((c) => (
            <CreationRow key={c.id} c={c} />
          ))}
        </Card>
      )}
    </>
  );
}

function ViewIcon({ icon, name }: { icon: React.ReactNode; name: string }) {
  return (
    <>
      {icon}
      <span className="sr-only">{name}</span>
    </>
  );
}

function firstLine(c: SavedCreation) {
  return c.result.linkedin[0]?.hook ?? c.result.x[0]?.posts[0] ?? c.analysis?.summary ?? "";
}

function CreationMeta({ c }: { c: SavedCreation }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {c.result.linkedin.length ? (
        <Badge tone="neutral">
          <TargetIcon platform="linkedin" className="size-3" /> {c.result.linkedin.length}
        </Badge>
      ) : null}
      {c.result.x.length ? (
        <Badge tone="neutral">
          <TargetIcon platform="x" className="size-2.5" /> {c.result.x.length}
        </Badge>
      ) : null}
      {c.isSample ? <Badge tone="warn">Sample</Badge> : null}
      {c.profileId ? <Badge tone="green">Brand voice</Badge> : null}
      {c.tags.slice(0, 3).map((t) => (
        <Badge key={t} tone="outline">
          #{t}
        </Badge>
      ))}
    </div>
  );
}

function CreationCard({ c }: { c: SavedCreation }) {
  return (
    <Link
      href={`/app/library/${c.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift"
    >
      <SourceThumb creation={c} className="aspect-[16/8] w-full rounded-none" />
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11.5px] text-muted">{formatRelative(c.createdAt)}</p>
        <h2 className="mt-1 line-clamp-2 break-words text-[15px] font-semibold leading-snug text-ink">{c.title}</h2>
        <p className="mt-2 line-clamp-2 whitespace-pre-line break-words text-[13px] leading-relaxed text-muted">{firstLine(c)}</p>
        <div className="mt-auto pt-4">
          <CreationMeta c={c} />
        </div>
      </div>
    </Link>
  );
}

function CreationRow({ c }: { c: SavedCreation }) {
  return (
    <Link href={`/app/library/${c.id}`} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-canvas">
      <SourceThumb creation={c} className="h-14 w-24 shrink-0" showCaption={false} />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[14px] font-medium">{c.title}</h2>
        <p className="mt-0.5 truncate text-[12.5px] text-muted">{firstLine(c).replace(/\n/g, " ")}</p>
      </div>
      <div className="hidden shrink-0 md:block">
        <CreationMeta c={c} />
      </div>
      <span className="hidden w-20 shrink-0 text-right text-[12px] text-muted sm:block">{formatRelative(c.createdAt)}</span>
    </Link>
  );
}

/* ── Inspiration (competitor inspiration) ─────────────────── */

function Inspiration() {
  const ws = useWorkspace();
  const pending = useWorkspacePending();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const intro = useRef<HTMLParagraphElement>(null);
  const [form, setForm] = useState({ text: "", author: "", url: "", note: "" });

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.text.trim()) return;
    workspace.addInspiration({
      text: form.text.trim(),
      author: form.author.trim(),
      url: form.url.trim(),
      note: form.note.trim(),
    });
    setForm({ text: "", author: "", url: "", note: "" });
    setOpen(false);
    toast("Saved to inspiration");
  };

  return (
    <>
      <Card className="mb-5 flex flex-col gap-4 bg-accent-soft/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Quote className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p ref={intro} tabIndex={-1} className="text-[14px] font-medium focus:outline-none">
              Collect posts you admire
            </p>
            <p className="mt-0.5 max-w-xl text-[13px] leading-relaxed text-muted">
              Save posts from people whose writing you like and note <em>why</em> they work. Use them to study
              structure and pacing — Sagely never copies their words into your drafts.
            </p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)} leading={<BookmarkPlus className="size-4" />} className="shrink-0">
          Save a post
        </Button>
      </Card>

      {pending && ws.inspirations.length === 0 ? (
        <Skeleton className="h-40 rounded-[var(--radius-card)]" />
      ) : ws.inspirations.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookmarkPlus className="size-5" />}
            title="No saved posts yet"
            description="Paste a LinkedIn or X post that stopped your scroll, plus a note on what made it good."
          />
        </Card>
      ) : (
        <ul className="columns-1 gap-4 sm:columns-2 xl:columns-3 [&>li]:mb-4">
          {ws.inspirations.map((i) => (
            <li key={i.id} className="break-inside-avoid">
              <Card className="group p-5">
                <p className="whitespace-pre-line break-words text-[13.5px] leading-relaxed text-ink">{i.text}</p>
                {i.note ? (
                  <p className="mt-3 break-words rounded-xl bg-canvas px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft">
                    <span className="font-medium text-primary">Why it works: </span>
                    {i.note}
                  </p>
                ) : null}
                <div className="mt-4 flex items-center justify-between gap-2 text-[12px] text-muted">
                  <span className="min-w-0 truncate">
                    {i.author || "Unknown author"} · {formatRelative(i.createdAt)}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {i.url ? (
                      <a
                        href={i.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="grid size-8 place-items-center rounded-lg hover:bg-cream"
                        aria-label="Open original post"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setRemoving(i.id)}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
                      aria-label={`Remove the saved post by ${i.author || "an unknown author"}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!removing}
        title="Remove this saved post?"
        description="The post and your note about it will be deleted. This can’t be undone."
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing) workspace.removeInspiration(removing);
          setRemoving(null);
          toast("Removed from inspiration");
          // The button that opened this went with the card, so give focus somewhere sensible to land.
          requestAnimationFrame(() => intro.current?.focus({ preventScroll: true }));
        }}
        onClose={() => setRemoving(null)}
      />
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Save a post you admire"
        description="Private to you. Used as a reference for structure, never as source text."
      >
        <form onSubmit={save} className="space-y-4">
          <div>
            <Label htmlFor="insp-text">Post text</Label>
            <Textarea
              id="insp-text"
              rows={6}
              value={form.text}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="insp-author">Author (optional)</Label>
              <Input
                id="insp-author"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                placeholder="Name or @handle"
              />
            </div>
            <div>
              <Label htmlFor="insp-url">Link (optional)</Label>
              <Input
                id="insp-url"
                type="url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="insp-note">Why does it work? (optional)</Label>
            <Input
              id="insp-note"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g. Two-line hook with a number, then a single lesson"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!form.text.trim()}>
              Save
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
