"use client";

import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FlaskConical, Plus, X } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { LogPublishedDialog } from "@/components/app/log-published-dialog";
import { Button } from "@/components/ui/button";
import { Badge, DemoBadge, Skeleton } from "@/components/ui/primitives";
import { canUse } from "@/lib/plans";
import { useHydrated, useWorkspace } from "@/lib/store";
import { AnalyticsIntegrations } from "./integrations";
import { Breakdowns, HookIntelligence, OverviewSection, SectionTitle } from "./sections";
import { InsightsSection } from "./insights";
import { GenerationContextCard } from "./context-card";
import { PostsTable } from "./posts-table";
import { EmptyLoop } from "./empty-loop";
import { Locked } from "./locked";
import { examplePosts } from "./example-data";

export function PerformanceView() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const [example, setExample] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; editId?: string }>({ open: false });
  const examples = useMemo(() => (example ? examplePosts() : []), [example]);

  const posts = example ? examples : ws.published;
  // One unreadable date would blank the weekly trend and break weekday grouping. The table still lists the post.
  const dated = useMemo(() => posts.filter((p) => !Number.isNaN(new Date(p.publishedAt).getTime())), [posts]);
  const isPro = canUse(ws.plan, "performanceIntelligence");
  // Example mode previews Pro sections so people can see what they unlock.
  const unlocked = isPro || example;

  const page = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  // The pressed button disappears and the page changes length, so start again from the top.
  function showExample(on: boolean) {
    flushSync(() => setExample(on));
    (on ? banner : page).current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }

  const header = (
    <PageHeader
      eyebrow={
        <span className="flex items-center gap-2">
          <Badge tone="green">Performance Intelligence</Badge>
          {hydrated && !isPro ? <Badge tone="outline">Pro</Badge> : null}
        </span>
      }
      title="What your audience responds to"
      description="Track your published posts, see which hooks, topics, formats and styles perform best — and feed it back into every new post."
      actions={
        example ? (
          <Button variant="secondary" leading={<X className="size-4" />} onClick={() => showExample(false)}>
            Exit example
          </Button>
        ) : ws.published.length ? (
          <>
            <Button variant="ghost" leading={<FlaskConical className="size-4" />} onClick={() => showExample(true)}>
              Example data
            </Button>
            <Button leading={<Plus className="size-4" />} onClick={() => setDialog({ open: true })}>
              Log a post
            </Button>
          </>
        ) : null
      }
    />
  );

  if (!hydrated) {
    return (
      <>
        {header}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 rounded-[var(--radius-card)]" />
          ))}
        </div>
        <Skeleton className="mt-3 h-72 rounded-[var(--radius-card)]" />
      </>
    );
  }

  return (
    <div ref={page} tabIndex={-1} className="pb-12 outline-none">
      {header}

      {example ? (
        <div
          ref={banner}
          tabIndex={-1}
          role="region"
          aria-label="Example data notice"
          className="mb-8 flex flex-col gap-3 rounded-2xl border border-warn/30 bg-warn-soft/70 px-4 py-3.5 outline-none sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <DemoBadge label="Example data" className="mt-0.5" />
            <p className="text-[13px] leading-relaxed text-ink-soft">
              <span className="font-semibold">Example data — not your posts.</span> 16 fictional posts showing how Performance
              Intelligence reads your results. Nothing here is saved.
              {!isPro ? " Breakdowns and insights are Pro features, unlocked here for preview." : ""}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => showExample(false)}>
            Exit example
          </Button>
        </div>
      ) : null}

      {posts.length === 0 ? (
        <div className="space-y-10">
          <EmptyLoop onLog={() => setDialog({ open: true })} onExample={() => showExample(true)} />
          <section className="space-y-4">
            <SectionTitle title="Where your numbers come from" description="Analytics imports and what’s available today." />
            <AnalyticsIntegrations />
          </section>
        </div>
      ) : (
        <div className="space-y-12">
          <OverviewSection posts={dated} />

          <Locked
            locked={!unlocked}
            title="Insights are a Pro feature"
            reason="See which patterns consistently work for your audience, with sample sizes and confidence for every insight."
          >
            <InsightsSection key={example ? "example" : "own"} posts={dated} aiAllowed={unlocked} />
          </Locked>

          <Locked
            locked={!unlocked}
            title="Hook intelligence is a Pro feature"
            reason="Find out whether curiosity, contrarian, personal or number-led hooks work best for you."
          >
            <HookIntelligence posts={dated} />
          </Locked>

          <section className="space-y-4">
            <SectionTitle title="Topics, formats & styles" description="Average engagement rate per group. Bars with fewer than 2 posts are muted." />
            <Locked
              locked={!unlocked}
              title="Topic, format & style intelligence"
              reason="Compare topics, formats and writing styles — including your own Brand Voice — by real engagement."
            >
              <Breakdowns posts={dated} />
            </Locked>
          </section>

          <GenerationContextCard posts={dated} example={example} />

          <PostsTable
            key={example ? "example-posts" : "own-posts"}
            posts={posts}
            readOnly={example}
            onLog={() => setDialog({ open: true })}
            onEdit={(id) => setDialog({ open: true, editId: id })}
          />

          <section className="space-y-4">
            <SectionTitle title="Where your numbers come from" description="Analytics imports and what’s available today." />
            <AnalyticsIntegrations />
          </section>
        </div>
      )}

      <LogPublishedDialog open={dialog.open} editId={dialog.editId} onClose={() => setDialog({ open: false })} />
    </div>
  );
}
