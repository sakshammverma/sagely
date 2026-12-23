"use client";

import { Fragment, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BarChart2, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Card, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Segmented } from "@/components/ui/interactive";
import { TargetIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { engagementRate, formatCount, formatER, formatLabel, hookLabel } from "@/lib/intelligence";
import { workspace } from "@/lib/store";
import type { PublishedPost } from "@/lib/types";
import { metricDraft, parseMetrics, type MetricDraft, type MetricKey } from "./metric-input";
import { SectionTitle } from "./sections";

const FIELDS: { key: MetricKey; label: string }[] = [
  { key: "impressions", label: "Impressions" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Shares" },
  { key: "clicks", label: "Clicks" },
];

const postName = (p: PublishedPost) => p.hook || p.content.slice(0, 120);

function postDate(iso: string, withYear?: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No date";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: withYear ? "numeric" : undefined });
}

const isDirty = (p: PublishedPost, draft: MetricDraft) => JSON.stringify(draft) !== JSON.stringify(metricDraft(p.metrics));

export function PostsTable({
  posts,
  readOnly,
  onLog,
  onEdit,
}: {
  posts: PublishedPost[];
  readOnly: boolean;
  onLog: () => void;
  onEdit: (id: string) => void;
}) {
  const [filter, setFilter] = useState<"all" | "linkedin" | "x">("all");
  // Open metric editors by post id. Kept here so filtering, or switching between the
  // table and the card list, doesn’t lose what was typed.
  const [drafts, setDrafts] = useState<Record<string, MetricDraft>>({});
  const [discard, setDiscard] = useState<{ post: PublishedPost; then?: () => void } | null>(null);
  const [removing, setRemoving] = useState<PublishedPost | null>(null);
  const section = useRef<HTMLElement>(null);
  const toast = useToast();
  const rows = useMemo(
    () =>
      [...posts]
        .filter((p) => filter === "all" || p.platform === filter)
        .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt)),
    [posts, filter],
  );

  function closeEditor(id: string) {
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== id)));
    // Both layouts are in the page; only the visible one can take focus.
    section.current?.querySelectorAll<HTMLElement>(`[data-metrics-toggle="${id}"]`).forEach((el) => el.focus());
  }

  /** Close a post’s metric editor, asking first if something was typed. */
  function leaveEditor(p: PublishedPost, then?: () => void) {
    if (drafts[p.id] && isDirty(p, drafts[p.id])) return setDiscard({ post: p, then });
    if (drafts[p.id]) closeEditor(p.id);
    then?.();
  }

  const actionsFor = (p: PublishedPost) => (
    <RowActions
      post={p}
      open={Boolean(drafts[p.id])}
      onEdit={() => leaveEditor(p, () => onEdit(p.id))}
      onMetrics={() => (drafts[p.id] ? leaveEditor(p) : setDrafts((d) => ({ ...d, [p.id]: metricDraft(p.metrics) })))}
      onRemove={() => setRemoving(p)}
    />
  );
  const editorFor = (p: PublishedPost) => (
    <MetricsEditor
      post={p}
      draft={drafts[p.id]}
      onChange={(key, value) => setDrafts((d) => ({ ...d, [p.id]: { ...d[p.id], [key]: value } }))}
      onDone={() => closeEditor(p.id)}
    />
  );

  const missing = posts.filter((p) => engagementRate(p.metrics) === null).length;

  return (
    <section ref={section} aria-labelledby="posts-h" className="space-y-4">
      <SectionTitle
        id="posts-h"
        title="Published posts"
        description={
          missing && !readOnly
            ? `${missing} post${missing === 1 ? " is" : "s are"} missing impressions — add them to include ${missing === 1 ? "it" : "them"} in analysis.`
            : "Everything you’ve logged, newest first."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              value={filter}
              onChange={setFilter}
              ariaLabel="Filter by platform"
              options={[
                { value: "all", label: "All" },
                { value: "linkedin", label: "LinkedIn" },
                { value: "x", label: "X" },
              ]}
            />
            {!readOnly ? (
              <Button size="sm" leading={<Plus className="size-3.5" />} onClick={onLog}>
                Log a post
              </Button>
            ) : null}
          </div>
        }
      />

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-6 text-[13px] text-muted">
            {filter === "all" ? "No posts yet." : `No ${filter === "x" ? "X" : "LinkedIn"} posts logged yet.`}
          </p>
        ) : (
          <>
            {/* Desktop / tablet table */}
            <table className="hidden w-full text-left text-[13px] md:table">
              <thead className="border-b border-line bg-canvas/60 text-[11.5px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="w-[42%] px-5 py-3 font-medium">Post</th>
                  <th scope="col" className="px-3 py-3 font-medium">Hook · Format</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">
                    <abbr title="Impressions" className="no-underline">
                      Impr.
                    </abbr>
                  </th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Comments</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">
                    <abbr title="Engagement rate" className="no-underline">
                      ER
                    </abbr>
                  </th>
                  {readOnly ? null : (
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const er = engagementRate(p.metrics);
                  return (
                    <Fragment key={p.id}>
                      <tr className="border-b border-line/70 align-top transition-colors last:border-0 hover:bg-canvas/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-start gap-2.5">
                            <TargetIcon platform={p.platform} className="mt-0.5 size-3.5 shrink-0" />
                            <div className="min-w-0">
                              <p className="line-clamp-3 font-medium xl:line-clamp-2 leading-snug text-ink [overflow-wrap:anywhere]">{postName(p)}</p>
                              <p className="mt-1 text-[12px] text-muted [overflow-wrap:anywhere]">
                                {postDate(p.publishedAt, true)}
                                {p.topic ? ` · ${p.topic}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone="sage">{hookLabel(p.hookCategory)}</Badge>
                            <Badge tone="neutral">{formatLabel(p.format)}</Badge>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums text-ink-soft">
                          {p.metrics.impressions !== null ? formatCount(p.metrics.impressions) : "—"}
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums text-ink-soft">{p.metrics.comments ?? "—"}</td>
                        <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-ink">
                          {er !== null ? formatER(er) : <span className="font-normal text-faint">—</span>}
                        </td>
                        {readOnly ? null : <td className="py-3.5 pl-1 pr-4">{actionsFor(p)}</td>}
                      </tr>
                      {drafts[p.id] ? (
                        <tr className="border-b border-line/70 bg-canvas/50">
                          <td colSpan={6} className="px-5 py-4">
                            {editorFor(p)}
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {rows.map((p) => {
                const er = engagementRate(p.metrics);
                return (
                  <li key={p.id} className="p-4">
                    <div className="flex items-start gap-2.5">
                      <TargetIcon platform={p.platform} className="mt-0.5 size-3.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink [overflow-wrap:anywhere]">{postName(p)}</p>
                        <p className="mt-1 text-[12px] text-muted [overflow-wrap:anywhere]">
                          {postDate(p.publishedAt)}
                          {p.topic ? ` · ${p.topic}` : ""} · {hookLabel(p.hookCategory)}
                        </p>
                        <div className="mt-2 flex gap-4 text-[12.5px] tabular-nums text-ink-soft">
                          <span>{p.metrics.impressions !== null ? formatCount(p.metrics.impressions) : "—"} impr.</span>
                          <span className="font-semibold text-ink">{er !== null ? formatER(er) : "—"} ER</span>
                        </div>
                      </div>
                      {readOnly ? null : actionsFor(p)}
                    </div>
                    {drafts[p.id] ? (
                      <div className="mt-3">
                        {editorFor(p)}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(discard)}
        title="Discard these metrics?"
        description="What you’ve typed hasn’t been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          if (!discard) return;
          setDiscard(null);
          closeEditor(discard.post.id);
          discard.then?.();
        }}
        onClose={() => setDiscard(null)}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this post?"
        description={
          removing ? (
            <span className="[overflow-wrap:anywhere]">
              “{postName(removing).slice(0, 120)}” and its metrics will be deleted from your history. This can’t be undone.
            </span>
          ) : null
        }
        confirmLabel="Remove post"
        onConfirm={() => {
          if (!removing) return;
          flushSync(() => setRemoving(null));
          flushSync(() => workspace.removePublished(removing.id));
          toast("Post removed", "info");
          // The row (or, after the last post, this whole section) is gone.
          document.getElementById(section.current ? "posts-h" : "loop-h")?.focus();
        }}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}

function RowActions({
  post,
  open,
  onEdit,
  onMetrics,
  onRemove,
}: {
  post: PublishedPost;
  open: boolean;
  onEdit: () => void;
  onMetrics: () => void;
  onRemove: () => void;
}) {
  const name = postName(post).slice(0, 60);
  return (
    <div className="flex shrink-0 justify-end gap-0.5">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Update metrics: ${name}`}
        title="Update metrics"
        aria-expanded={open}
        data-metrics-toggle={post.id}
        onClick={onMetrics}
      >
        <BarChart2 className="size-4" />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label={`Edit post: ${name}`} title="Edit post" onClick={onEdit}>
        <Pencil className="size-3.5" />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label={`Remove post: ${name}`} title="Remove post" onClick={onRemove}>
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}

function MetricsEditor({
  post,
  draft,
  onChange,
  onDone,
}: {
  post: PublishedPost;
  draft: MetricDraft;
  onChange: (key: MetricKey, value: string) => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const { metrics, errors, firstError } = parseMetrics(draft);

  return (
    <form
      ref={form}
      aria-label={`Metrics for ${postName(post).slice(0, 60)}`}
      className="flex flex-col gap-3 lg:flex-row lg:items-start"
      onSubmit={(e) => {
        e.preventDefault();
        if (firstError) {
          form.current?.querySelector<HTMLElement>(`[id="${uid}-${firstError}"]`)?.focus();
          return;
        }
        const any = Object.values(metrics).some((v) => v !== null);
        workspace.updatePublished(post.id, {
          metrics,
          metricsSource: "manual",
          metricsUpdatedAt: any ? new Date().toISOString() : null,
        });
        toast("Metrics updated");
        onDone();
      }}
    >
      <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-5">
        {FIELDS.map((f, i) => (
          <div key={f.key}>
            <label htmlFor={`${uid}-${f.key}`} className="text-[11.5px] text-muted">
              {f.label}
            </label>
            <Input
              id={`${uid}-${f.key}`}
              inputMode="numeric"
              autoFocus={i === 0}
              value={draft[f.key]}
              placeholder="—"
              onChange={(e) => onChange(f.key, e.target.value)}
              aria-invalid={errors[f.key] ? true : undefined}
              aria-describedby={errors[f.key] ? `${uid}-${f.key}-error` : undefined}
              className="mt-1 tabular-nums"
            />
            <div role="alert">
              {errors[f.key] ? (
                <p id={`${uid}-${f.key}-error`} className="mt-1 text-[12px] leading-snug text-danger">
                  {errors[f.key]}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 lg:mt-7">
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" type="submit">
          Save metrics
        </Button>
      </div>
    </form>
  );
}
