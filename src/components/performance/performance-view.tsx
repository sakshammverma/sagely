"use client";

import { useMemo, useState } from "react";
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
  const isPro = canUse(ws.plan, "performanceIntelligence");
  // Example mode previews Pro sections so people can see what they unlock.
  const unlocked = isPro || example;

  const header = (
    <PageHeader
      eyebrow={
        <span className="flex items-center gap-2">
          <Badge tone="green">Performance Intelligence</Badge>
          {!isPro ? <Badge tone="outline">Pro</Badge> : null}
        </span>
      }
      title="What your audience responds to"
      description="Track your published posts, see which hooks, topics, formats and styles perform best — and feed it back into every new post."
      actions={
        example ? (
          <Button variant="secondary" leading={<X className="size-4" />} onClick={() => setExample(false)}>
            Exit example
          </Button>
        ) : ws.published.length ? (
          <>
            <Button variant="ghost" leading={<FlaskConical className="size-4" />} onClick={() => setExample(true)}>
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
    <div className="pb-12">
      {header}

      {example ? (
        <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-warn/30 bg-warn-soft/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <DemoBadge label="Example data" className="mt-0.5" />
            <p className="text-[13px] leading-relaxed text-ink-soft">
              <span className="font-semibold">Example data — not your posts.</span> 16 fictional posts showing how Performance
              Intelligence reads your results. Nothing here is saved.
              {!isPro ? " Breakdowns and insights are Pro features, unlocked here for preview." : ""}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setExample(false)}>
            Exit example
          </Button>
        </div>
      ) : null}

      {posts.length === 0 ? (
        <div className="space-y-10">
          <EmptyLoop onLog={() => setDialog({ open: true })} onExample={() => setExample(true)} />
          <section className="space-y-4">
            <SectionTitle title="Where your numbers come from" description="Analytics imports and what’s available today." />
            <AnalyticsIntegrations />
          </section>
        </div>
      ) : (
        <div className="space-y-12">
          <OverviewSection posts={posts} />

          <Locked
            locked={!unlocked}
            title="Insights are a Pro feature"
            reason="See which patterns consistently work for your audience, with sample sizes and confidence for every insight."
          >
            <InsightsSection posts={posts} aiAllowed={unlocked} />
          </Locked>

          <Locked
            locked={!unlocked}
            title="Hook intelligence is a Pro feature"
            reason="Find out whether curiosity, contrarian, personal or number-led hooks work best for you."
          >
            <HookIntelligence posts={posts} />
          </Locked>

          <section className="space-y-4">
            <SectionTitle title="Topics, formats & styles" description="Average engagement rate per group. Bars with fewer than 2 posts are muted." />
            <Locked
              locked={!unlocked}
              title="Topic, format & style intelligence"
              reason="Compare topics, formats and writing styles — including your own Brand Voice — by real engagement."
            >
              <Breakdowns posts={posts} />
            </Locked>
          </section>

          <GenerationContextCard posts={posts} example={example} />

          <PostsTable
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
