"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/components/app/me";
import {
  ArrowLeft,
  CalendarPlus,
  Download,
  ExternalLink,
  FileSearch,
  Image as ImageIcon,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { LogPublishedDialog } from "@/components/app/log-published-dialog";
import { Button, LinkButton } from "@/components/ui/button";
import { Dialog, Disclosure, Segmented } from "@/components/ui/interactive";
import { Badge, Card, CardHeader, EmptyState, Skeleton } from "@/components/ui/primitives";
import { LinkedInIcon, SourceIcon, TargetIcon, XIcon, sourceLabel } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { STYLES, labelFor } from "@/lib/options";
import { useWorkspace, workspace } from "@/lib/store";
import type { LinkedInVariant, SavedCreation, TargetPlatform, XVariant } from "@/lib/types";
import { cn, formatRelative, wordCount } from "@/lib/utils";
import { useSyncStatus } from "@/lib/workspace-sync";
import { CopyButton } from "./copy-button";
import { creationToMarkdown, downloadFile, linkedinText, slugify, xText } from "./helpers";
import { PlanPostDialog, type PlanPostInitial } from "./plan-post-dialog";
import { SourceThumb } from "./source-thumb";
import { TagEditor } from "./tag-editor";
import { useWorkspacePending } from "./use-workspace-pending";

type LogInitial = React.ComponentProps<typeof LogPublishedDialog>["initial"];

export function CreationDetail() {
  const params = useParams<{ id: string }>();
  const ws = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const sync = useSyncStatus();
  const pending = useWorkspacePending();
  const [deleted, setDeleted] = useState(false);
  const c = ws.creations.find((x) => x.id === params.id);

  if (!c && (pending || deleted)) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-80 rounded-[var(--radius-card)]" />
      </div>
    );
  }

  if (!c) {
    return (
      <Card className="mt-6">
        <h1 className="sr-only">Creation not found</h1>
        <EmptyState
          icon={<FileSearch className="size-5" />}
          title="This creation isn’t here"
          description={
            !me.data?.user
              ? "It may have been deleted, or it was saved in a different browser. While you’re signed out, your library stays on the device where you created it."
              : sync.state === "error"
                ? "We couldn’t sync with your account just now, so it may not have reached this device. We’ll keep trying."
                : "It may have been deleted, or it hasn’t synced yet from the device where you created it."
          }
          action={<LinkButton href="/app/library">Back to Post Library</LinkButton>}
        />
      </Card>
    );
  }

  return (
    <Detail
      c={c}
      onDelete={() => {
        // Shows a skeleton, not “isn’t here”, until the library opens.
        setDeleted(true);
        workspace.removeCreation(c.id);
        toast("Creation deleted");
        router.replace("/app/library");
      }}
    />
  );
}

function Detail({ c, onDelete }: { c: SavedCreation; onDelete: () => void }) {
  const hasLinkedIn = c.result.linkedin.length > 0;
  const [platform, setPlatform] = useState<TargetPlatform>(hasLinkedIn ? "linkedin" : "x");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [plan, setPlan] = useState<PlanPostInitial | null>(null);
  const [log, setLog] = useState<LogInitial | null>(null);

  const base = {
    creationId: c.id,
    settings: c.settings,
    style: c.settings.style,
    sourceUrl: c.sourceUrl ?? undefined,
    topic: c.analysis?.mainTopic,
  };

  const logLinkedIn = (v: LinkedInVariant) =>
    setLog({ ...base, platform: "linkedin", content: linkedinText(v), hook: v.hook, variantId: v.id, hasImage: false });
  const logX = (v: XVariant) =>
    setLog({ ...base, platform: "x", content: xText(v), hook: v.posts[0]?.split("\n")[0] ?? "", variantId: v.id, hasImage: false });

  return (
    <div className="pb-10">
      <Link
        href="/app/library"
        className="-mt-2 mb-3 inline-flex items-center gap-1.5 py-2 text-[13px] font-medium text-muted transition hover:text-ink"
      >
        <ArrowLeft className="size-3.5" /> Post Library
      </Link>

      <header className="mb-8 flex animate-fade-up flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <SourceIcon platform={c.sourcePlatform} className="size-3.5" />
              {c.sourcePlatform === "unknown" ? "Pasted text" : sourceLabel(c.sourcePlatform)}
            </span>
            <span aria-hidden>·</span>
            <span>{formatRelative(c.createdAt)}</span>
            <span aria-hidden>·</span>
            <span>{labelFor(STYLES, c.settings.style)}</span>
            {c.isSample ? <Badge tone="warn">Sample — not AI output</Badge> : null}
            {c.profileId ? <Badge tone="green">Brand voice</Badge> : null}
            {c.usedPerformance ? <Badge tone="sage">Performance-informed</Badge> : null}
          </div>
          <h1 className="max-w-3xl break-words font-display text-[32px] leading-[1.08] tracking-[-0.015em] sm:text-[40px]">{c.title}</h1>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <LinkButton href={`/app/create?from=${c.id}`} leading={<RefreshCw className="size-4" />}>
            Regenerate in another style
          </LinkButton>
          <Button
            variant="secondary"
            leading={<Download className="size-4" />}
            onClick={() => downloadFile(`${slugify(c.title)}.md`, creationToMarkdown(c), "text/markdown")}
          >
            Export
          </Button>
          <Button variant="ghost" size="icon" aria-label="Delete creation" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <Segmented
              value={platform}
              onChange={setPlatform}
              ariaLabel="Platform"
              options={[
                {
                  value: "linkedin",
                  label: `LinkedIn · ${c.result.linkedin.length}`,
                  icon: <LinkedInIcon className="size-3.5" />,
                  disabled: !hasLinkedIn,
                },
                {
                  value: "x",
                  label: `X · ${c.result.x.length}`,
                  icon: <XIcon className="size-3" />,
                  disabled: c.result.x.length === 0,
                },
              ]}
            />
          </div>

          {platform === "linkedin"
            ? c.result.linkedin.map((v, i) => (
                <VariantCard
                  key={v.id}
                  index={i}
                  angle={v.angle}
                  platform="linkedin"
                  text={linkedinText(v)}
                  onLog={() => logLinkedIn(v)}
                  onPlan={() => setPlan({ text: linkedinText(v), platform: "linkedin", creationId: c.id })}
                >
                  <p className="whitespace-pre-line break-words text-[14.5px] font-semibold leading-relaxed text-ink">{v.hook}</p>
                  <p className="mt-3 whitespace-pre-line break-words text-[14px] leading-relaxed text-ink-soft">{v.body}</p>
                  {v.hashtags.length ? (
                    <p className="mt-3 break-words text-[13.5px] text-linkedin">
                      {v.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}
                    </p>
                  ) : null}
                </VariantCard>
              ))
            : c.result.x.map((v, i) => (
                <VariantCard
                  key={v.id}
                  index={i}
                  angle={v.angle}
                  platform="x"
                  text={xText(v)}
                  onLog={() => logX(v)}
                  onPlan={() => setPlan({ text: xText(v), platform: "x", creationId: c.id })}
                >
                  <ol className="space-y-3">
                    {v.posts.map((p, j) => (
                      <li key={j} className="relative rounded-xl border border-line bg-canvas/50 p-3.5">
                        {v.posts.length > 1 ? (
                          <span className="mb-1.5 block text-[11px] font-medium tabular-nums text-muted">
                            {j + 1}/{v.posts.length}
                          </span>
                        ) : null}
                        <p className="whitespace-pre-line break-words text-[14px] leading-relaxed text-ink">{p}</p>
                        <span
                          className={cn(
                            "mt-2 block text-right text-[11px] tabular-nums",
                            p.length > 280 ? "font-medium text-danger" : "text-faint",
                          )}
                        >
                          {p.length}/280
                        </span>
                      </li>
                    ))}
                  </ol>
                </VariantCard>
              ))}

          {c.result.visual ? (
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.12em] text-sage">
                <ImageIcon className="size-3.5" /> Visual suggestion · {c.result.visual.type.replace("-", " ")}
              </div>
              <div className="mt-4 grid gap-5 sm:grid-cols-[220px_1fr] sm:items-center">
                <div className="flex aspect-square flex-col justify-between rounded-2xl bg-primary p-5 text-[#f4f1e8]">
                  <span className="font-display text-[40px] leading-none text-sage-soft">“</span>
                  <p className="font-display text-[19px] leading-[1.15]">{c.result.visual.headline}</p>
                  <p className="text-[10.5px] uppercase tracking-[0.14em] text-sage-soft">
                    {c.result.visual.supportingText}
                  </p>
                </div>
                <p className="text-[13.5px] leading-relaxed text-muted">
                  <span className="font-medium text-ink">Why this visual: </span>
                  {c.result.visual.rationale}
                  <br />
                  <Link href={`/app/create?from=${c.id}`} className="mt-1 inline-block py-1.5 font-medium text-primary hover:underline">
                    Open in studio to render and download <span aria-hidden>→</span>
                  </Link>
                </p>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card className="overflow-hidden">
            <SourceThumb creation={c} className="aspect-video w-full rounded-none" />
            <div className="p-5">
              <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-muted">Source</p>
              {c.sourceUrl && !c.isSample ? (
                <a
                  href={c.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex max-w-full items-center gap-1.5 py-1.5 text-[13.5px] font-medium text-primary hover:underline"
                >
                  <span className="truncate">{c.sourceUrl.replace(/^https?:\/\/(www\.)?/, "")}</span>
                  <ExternalLink className="size-3.5 shrink-0" />
                </a>
              ) : (
                <p className="mt-1.5 text-[13.5px] text-ink-soft">
                  {c.isSample ? "Fictional sample video" : "Text pasted or uploaded manually"}
                </p>
              )}
              <p className="mb-2 mt-5 text-[12px] font-medium uppercase tracking-[0.12em] text-muted">Tags</p>
              <TagEditor tags={c.tags} onChange={(tags) => workspace.setTags(c.id, tags)} />
            </div>
          </Card>

          {c.analysis ? (
            <Card>
              <CardHeader as="h2" title="Content understanding" description={c.analysis.tone} />
              <div className="space-y-4 px-5 pb-5 pt-4 text-[13.5px] sm:px-6 sm:pb-6">
                <div>
                  <p className="text-[12px] text-muted">Main topic</p>
                  <p className="mt-0.5 font-medium leading-snug">{c.analysis.mainTopic}</p>
                </div>
                {c.analysis.keyTakeaways.length ? (
                  <div>
                    <p className="text-[12px] text-muted">Key takeaways</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {c.analysis.keyTakeaways.map((t, i) => (
                        <li key={i} className="flex gap-2 leading-snug text-ink-soft">
                          <span className="mt-[7px] size-1 shrink-0 rounded-full bg-sage" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {c.analysis.quotes.length ? (
                  <div>
                    <p className="text-[12px] text-muted">Quotable lines</p>
                    {c.analysis.quotes.map((q, i) => (
                      <blockquote key={i} className="mt-1.5 border-l-2 border-wine/60 pl-3 font-display text-[16px] italic leading-snug">
                        {q}
                      </blockquote>
                    ))}
                  </div>
                ) : null}
                <div>
                  <p className="text-[12px] text-muted">Audience</p>
                  <p className="mt-0.5 leading-snug text-ink-soft">{c.analysis.targetAudience}</p>
                </div>
              </div>
            </Card>
          ) : null}

          {c.transcript ? (
            <Disclosure title="Transcript" description={`${wordCount(c.transcript).toLocaleString()} words`}>
              <p className="thin-scroll max-h-80 overflow-y-auto whitespace-pre-line break-words text-[13px] leading-relaxed text-ink-soft">
                {c.transcript}
              </p>
              <div className="mt-3">
                <CopyButton text={c.transcript} label="Copy transcript" />
              </div>
            </Disclosure>
          ) : null}
        </aside>
      </div>

      <PlanPostDialog open={!!plan} onClose={() => setPlan(null)} initial={plan ?? undefined} />
      <LogPublishedDialog open={!!log} onClose={() => setLog(null)} initial={log ?? undefined} />

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this creation?"
        description="This removes the source, transcript, analysis and all variations. Planned calendar slots for it are removed too. This can’t be undone."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            leading={<Trash2 className="size-4" />}
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

function VariantCard({
  index,
  angle,
  platform,
  text,
  onLog,
  onPlan,
  children,
}: {
  index: number;
  angle: string;
  platform: TargetPlatform;
  text: string;
  onLog: () => void;
  onPlan: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="animate-fade-up overflow-hidden" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          <TargetIcon platform={platform} className="size-3.5 shrink-0" />
          <h2 className="font-medium">
            <span className="sr-only">{platform === "x" ? "X" : "LinkedIn"} </span>Variation {index + 1}
          </h2>
          <Badge tone="sage" className="max-w-full">
            <span className="truncate" title={angle}>
              {angle}
            </span>
          </Badge>
        </div>
        <span className="shrink-0 text-[12px] tabular-nums text-muted">{text.length.toLocaleString()} chars</span>
      </div>
      <div className="px-5 py-5">{children}</div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-canvas/50 px-5 py-3">
        <CopyButton text={text} />
        <Button size="sm" variant="secondary" leading={<CalendarPlus className="size-3.5" />} onClick={onPlan}>
          Add to calendar
        </Button>
        <Button size="sm" variant="ghost" leading={<Send className="size-3.5" />} onClick={onLog} className="sm:ml-auto">
          Log as published
        </Button>
      </div>
    </Card>
  );
}
