"use client";

import { Fragment, useMemo, useState } from "react";
import { BarChart2, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Card, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/interactive";
import { TargetIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { engagementRate, formatCount, formatER, formatLabel, hookLabel } from "@/lib/intelligence";
import { workspace } from "@/lib/store";
import type { PostMetrics, PublishedPost } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./sections";

const FIELDS: { key: keyof PostMetrics; label: string }[] = [
  { key: "impressions", label: "Impressions" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Shares" },
  { key: "clicks", label: "Clicks" },
];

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
  const [editing, setEditing] = useState<string | null>(null);
  const rows = useMemo(
    () =>
      [...posts]
        .filter((p) => filter === "all" || p.platform === filter)
        .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt)),
    [posts, filter],
  );
  const missing = posts.filter((p) => engagementRate(p.metrics) === null).length;

  return (
    <section aria-labelledby="posts-h" className="space-y-4">
      <SectionTitle
        id="posts-h"
        title="Published posts"
        description={
          missing && !readOnly
            ? `${missing} post${missing === 1 ? " is" : "s are"} missing impressions — add them to include ${missing === 1 ? "it" : "them"} in analysis.`
            : "Everything you’ve logged, newest first."
        }
        action={
          <div className="flex items-center gap-2">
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
          <p className="p-6 text-[13px] text-muted">No posts for this filter.</p>
        ) : (
          <>
            {/* Desktop / tablet table */}
            <table className="hidden w-full text-left text-[13px] md:table">
              <thead className="border-b border-line bg-canvas/60 text-[11.5px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Post</th>
                  <th className="px-3 py-3 font-medium">Hook · Format</th>
                  <th className="px-3 py-3 text-right font-medium">Impr.</th>
                  <th className="px-3 py-3 text-right font-medium">Comments</th>
                  <th className="px-3 py-3 text-right font-medium">ER</th>
                  <th className="px-5 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const er = engagementRate(p.metrics);
                  return (
                    <Fragment key={p.id}>
                      <tr className="border-b border-line/70 align-top transition-colors last:border-0 hover:bg-canvas/40">
                        <td className="max-w-[340px] px-5 py-3.5">
                          <div className="flex items-start gap-2.5">
                            <TargetIcon platform={p.platform} className="mt-0.5 size-3.5 shrink-0" />
                            <div className="min-w-0">
                              <p className="line-clamp-2 font-medium leading-snug text-ink">{p.hook || p.content.slice(0, 120)}</p>
                              <p className="mt-1 text-[12px] text-muted">
                                {new Date(p.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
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
                        <td className="px-5 py-3.5">
                          {!readOnly ? <RowActions post={p} onEdit={onEdit} onMetrics={() => setEditing(editing === p.id ? null : p.id)} /> : null}
                        </td>
                      </tr>
                      {editing === p.id ? (
                        <tr className="border-b border-line/70 bg-canvas/50">
                          <td colSpan={6} className="px-5 py-4">
                            <MetricsEditor post={p} onDone={() => setEditing(null)} />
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
                        <p className="line-clamp-2 text-[13.5px] font-medium leading-snug text-ink">{p.hook || p.content.slice(0, 120)}</p>
                        <p className="mt-1 text-[12px] text-muted">
                          {new Date(p.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          {p.topic ? ` · ${p.topic}` : ""} · {hookLabel(p.hookCategory)}
                        </p>
                        <div className="mt-2 flex gap-4 text-[12.5px] tabular-nums text-ink-soft">
                          <span>{p.metrics.impressions !== null ? formatCount(p.metrics.impressions) : "—"} impr.</span>
                          <span className="font-semibold text-ink">{er !== null ? formatER(er) : "—"} ER</span>
                        </div>
                      </div>
                      {!readOnly ? <RowActions post={p} onEdit={onEdit} onMetrics={() => setEditing(editing === p.id ? null : p.id)} /> : null}
                    </div>
                    {editing === p.id ? (
                      <div className="mt-3">
                        <MetricsEditor post={p} onDone={() => setEditing(null)} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </section>
  );
}

function RowActions({ post, onEdit, onMetrics }: { post: PublishedPost; onEdit: (id: string) => void; onMetrics: () => void }) {
  const toast = useToast();
  return (
    <div className="flex justify-end gap-0.5">
      <Button size="icon-sm" variant="ghost" aria-label="Update metrics" title="Update metrics" onClick={onMetrics}>
        <BarChart2 className="size-4" />
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label="Edit post" title="Edit post" onClick={() => onEdit(post.id)}>
        <Pencil className="size-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Delete post"
        title="Delete"
        onClick={() => {
          if (window.confirm("Remove this post and its metrics?")) {
            workspace.removePublished(post.id);
            toast("Post removed", "info");
          }
        }}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}

function MetricsEditor({ post, onDone }: { post: PublishedPost; onDone: () => void }) {
  const toast = useToast();
  const [vals, setVals] = useState<Record<keyof PostMetrics, string>>(() => ({
    impressions: post.metrics.impressions?.toString() ?? "",
    likes: post.metrics.likes?.toString() ?? "",
    comments: post.metrics.comments?.toString() ?? "",
    shares: post.metrics.shares?.toString() ?? "",
    clicks: post.metrics.clicks?.toString() ?? "",
  }));
  const parse = (v: string) => (v.trim() ? Math.max(0, parseInt(v, 10)) : null);

  return (
    <form
      className="flex flex-col gap-3 lg:flex-row lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const metrics: PostMetrics = {
          impressions: parse(vals.impressions),
          likes: parse(vals.likes),
          comments: parse(vals.comments),
          shares: parse(vals.shares),
          clicks: parse(vals.clicks),
        };
        workspace.updatePublished(post.id, { metrics, metricsSource: "manual", metricsUpdatedAt: new Date().toISOString() });
        toast("Metrics updated");
        onDone();
      }}
    >
      <div className="grid flex-1 grid-cols-3 gap-2 sm:grid-cols-5">
        {FIELDS.map((f) => (
          <label key={f.key} className="text-[11.5px] text-muted">
            {f.label}
            <Input
              inputMode="numeric"
              value={vals[f.key]}
              placeholder="—"
              onChange={(e) => setVals((s) => ({ ...s, [f.key]: e.target.value.replace(/[^\d]/g, "") }))}
              className={cn("mt-1 h-9 tabular-nums")}
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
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
