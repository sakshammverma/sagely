"use client";

import { useId, useMemo, useState } from "react";
import {
  CalendarPlus,
  Check,
  Copy,
  Fingerprint,
  ImageIcon,
  LineChart,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label } from "@/components/ui/primitives";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { LogPublishedDialog, type LogPublishedInitial } from "@/components/app/log-published-dialog";
import type { BrandContext } from "@/lib/brand-context";
import { canUse, type PlanId } from "@/lib/plans";
import { scoreLinkedIn, scoreX } from "@/lib/scoring";
import { workspace } from "@/lib/store";
import type {
  ContentAnalysis,
  GenerationResult,
  GenerationSettings,
  LinkedInVariant,
  PerformanceContext,
  TargetPlatform,
  XVariant,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { HooksPanel } from "./hooks-panel";
import { LinkedInEditor, XEditor, linkedInText } from "./post-editors";
import { QuoteCardStudio } from "./quote-card";
import { ScorePanel } from "./score-panel";
import { ProcessingSteps } from "./understanding-panel";

type Tab = "linkedin" | "x" | "visual" | "hooks";

export type OutputMeta = {
  isSample: boolean;
  personalizedBrand: boolean;
  personalizedPerformance: boolean;
  performanceSampleSize: number;
  /** What these posts were generated with; null for samples. */
  settings: GenerationSettings | null;
};

export function OutputsPanel({
  result,
  onChange,
  meta,
  generating,
  creationId,
  profileId,
  settings,
  analysis,
  sourceUrl,
  brand,
  performance,
  plan,
  authorName,
  aiConfigured,
  imageGenAvailable,
}: {
  result: GenerationResult | null;
  onChange: (r: GenerationResult) => void;
  meta: OutputMeta;
  generating: boolean;
  creationId: string | null;
  profileId: string | null;
  settings: GenerationSettings;
  analysis: ContentAnalysis | null;
  sourceUrl: string | null;
  brand: BrandContext | null;
  performance: PerformanceContext | null;
  plan: PlanId;
  authorName: string;
  aiConfigured: boolean | null;
  imageGenAvailable: boolean;
}) {
  const toast = useToast();
  const { open: openUpgrade } = useUpgrade();
  const [tab, setTab] = useState<Tab>("linkedin");
  const [liIdx, setLiIdx] = useState(0);
  const [xIdx, setXIdx] = useState(0);
  const [lastPlatform, setLastPlatform] = useState<TargetPlatform>("linkedin");
  const [attachment, setAttachment] = useState<{ resultId: string; url: string } | null>(null);
  const [rated, setRated] = useState<Record<string, "up" | "down">>({});
  const [downFor, setDownFor] = useState<string | null>(null);
  const [approveOffer, setApproveOffer] = useState<string | null>(null);
  const [logInitial, setLogInitial] = useState<LogPublishedInitial | null>(null);
  const [planFor, setPlanFor] = useState<{ platform: TargetPlatform; text: string } | null>(null);

  const hasLi = Boolean(result?.linkedin.length);
  const hasX = Boolean(result?.x.length);
  const activeTab: Tab = tab === "linkedin" && !hasLi && hasX ? "x" : tab === "x" && !hasX && hasLi ? "linkedin" : tab;

  const li = result?.linkedin[Math.min(liIdx, (result?.linkedin.length ?? 1) - 1)] ?? null;
  const x = result?.x[Math.min(xIdx, (result?.x.length ?? 1) - 1)] ?? null;

  // The visual belongs to one set of posts, so new posts start without the old card.
  const resultId = result?.linkedin[0]?.id ?? result?.x[0]?.id ?? "";
  const image = attachment?.resultId === resultId ? attachment.url : null;

  const showTab = (next: Tab) => {
    setTab(next);
    if (next === "linkedin" || next === "x") setLastPlatform(next);
  };

  const report = useMemo(() => {
    if (activeTab === "x" && x) return scoreX(x.posts, settings.cta !== "none");
    if (li) return scoreLinkedIn(li.hook, li.body, li.hashtags, settings.cta !== "none");
    return null;
  }, [activeTab, li, x, settings.cta]);

  if (generating && !result) return <GeneratingState brand={Boolean(brand)} perf={Boolean(performance)} />;
  if (!result) return <EmptyOutputs />;

  const updateLi = (v: LinkedInVariant) => onChange({ ...result, linkedin: result.linkedin.map((x) => (x.id === v.id ? v : x)) });
  const updateX = (v: XVariant) => onChange({ ...result, x: result.x.map((x) => (x.id === v.id ? v : x)) });

  const xText = (v: XVariant) => v.posts.filter((p) => p.trim()).join("\n\n");

  // On the Visual and Hooks tabs this is still the draft last looked at.
  const wantedPlatform: TargetPlatform = activeTab === "linkedin" || activeTab === "x" ? activeTab : lastPlatform;
  const currentPlatform: TargetPlatform = wantedPlatform === "x" ? (hasX ? "x" : "linkedin") : hasLi ? "linkedin" : "x";
  const currentText = currentPlatform === "x" ? (x ? xText(x) : "") : li ? linkedInText(li) : "";
  const currentVariantId = currentPlatform === "x" ? x?.id : li?.id;

  const variantCount = currentPlatform === "x" ? result.x.length : result.linkedin.length;
  const variantLetter = String.fromCharCode(65 + Math.min(currentPlatform === "x" ? xIdx : liIdx, variantCount - 1));
  const targetLabel = `${currentPlatform === "x" ? "X" : "LinkedIn"} post${variantCount > 1 ? ` ${variantLetter}` : ""}`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied to clipboard");
    } catch {
      toast("Couldn’t access the clipboard", "error");
    }
  };

  const rate = (rating: "up" | "down", reason: string | null = null) => {
    if (!currentVariantId) return;
    workspace.addFeedback({
      profileId,
      creationId,
      variantId: currentVariantId,
      platform: currentPlatform,
      rating,
      reason,
      excerpt: currentText.slice(0, 400),
    });
    setRated((r) => ({ ...r, [currentVariantId]: rating }));
    setDownFor(null);
    setApproveOffer(rating === "up" ? currentVariantId : null);
    toast(
      !profileId
        ? "Thanks — feedback saved"
        : rating === "up"
          ? "Noted — your Brand DNA will lean this way"
          : "Thanks — we’ll steer away from this",
    );
  };

  const applyHook = (hook: string) => {
    if (currentPlatform === "x" && x) {
      // The hook is the first paragraph; keep the rest of the post. A one-paragraph post stays below the new hook.
      const [first = "", ...rest] = x.posts;
      const [, ...paragraphs] = first.split(/\n\s*\n/);
      const kept = paragraphs.length || rest.length ? paragraphs : [first];
      updateX({ ...x, posts: [[hook, ...kept].filter((p) => p.trim()).join("\n\n"), ...rest] });
    } else if (li) {
      updateLi({ ...li, hook });
    }
    showTab(currentPlatform);
    toast("Hook applied");
  };

  return (
    <div className="animate-fade-up">
      {/* Header: tabs + badges */}
      <div className="mb-4 flex flex-col gap-3 @xl:flex-row @xl:items-center @xl:justify-between">
        <div className="scrollbar-none -m-1 max-w-[calc(100%+0.5rem)] overflow-x-auto p-1">
          <Segmented
            value={activeTab}
            onChange={showTab}
            ariaLabel="Output type"
            options={[
              { value: "linkedin", label: `LinkedIn${hasLi ? ` · ${result.linkedin.length}` : ""}`, icon: <LinkedInIcon className="size-3.5 text-linkedin" />, disabled: !hasLi, hint: hasLi ? undefined : "No LinkedIn posts in this draft" },
              { value: "x", label: `X${hasX ? ` · ${result.x.length}` : ""}`, icon: <XIcon className="size-3 text-x" />, disabled: !hasX, hint: hasX ? undefined : "No X posts in this draft" },
              { value: "visual", label: "Visual", icon: <ImageIcon className="hidden size-3.5 @sm:block" /> },
              { value: "hooks", label: "Hooks", icon: <Zap className="hidden size-3.5 @sm:block" /> },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {meta.isSample ? <Badge tone="warn" dot>Pre-written sample</Badge> : null}
          {meta.personalizedBrand ? (
            <Badge tone="green" className="gap-1">
              <Fingerprint className="size-3" /> Your voice
            </Badge>
          ) : null}
          {meta.personalizedPerformance ? (
            <Badge tone="sage" className="gap-1" title="Patterns from your tracked posts were used as guidance">
              <LineChart className="size-3" /> Learned from {meta.performanceSampleSize ? `${meta.performanceSampleSize} posts` : "your posts"}
            </Badge>
          ) : null}
          {!meta.isSample && creationId ? (
            <Badge tone="outline" className="gap-1">
              <Check className="size-3" /> Saved
            </Badge>
          ) : null}
        </div>
      </div>

      {generating ? (
        <div role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[12.5px] text-muted">
          <span className="size-2 animate-breathe rounded-full bg-primary" /> Writing fresh variations…
        </div>
      ) : null}

      {activeTab === "linkedin" || activeTab === "x" ? (
        <div inert={generating} className={cn("grid gap-5 @min-[640px]:grid-cols-[minmax(0,1fr)_290px]", generating && "opacity-60")}>
          <div className="min-w-0">
            <VariantPills
              items={(activeTab === "x" ? result.x : result.linkedin).map((v) => v.angle)}
              value={activeTab === "x" ? Math.min(xIdx, result.x.length - 1) : Math.min(liIdx, result.linkedin.length - 1)}
              onChange={(i) => (activeTab === "x" ? setXIdx(i) : setLiIdx(i))}
            />
            {activeTab === "linkedin" && li ? (
              <LinkedInEditor key={li.id} variant={li} onChange={updateLi} authorName={authorName} image={image} onRemoveImage={() => setAttachment(null)} />
            ) : null}
            {activeTab === "x" && x ? <XEditor key={x.id} variant={x} onChange={updateX} authorName={authorName} /> : null}

            {/* Actions */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" leading={<Copy className="size-3.5" />} disabled={!currentText} onClick={() => copy(currentText)}>
                Copy {currentPlatform === "x" && x && x.posts.length > 1 ? "thread" : "post"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                leading={<Send className="size-3.5" />}
                disabled={meta.isSample || !currentText}
                title="Record that you published this and add its metrics"
                onClick={() =>
                  setLogInitial({
                    platform: currentPlatform,
                    content: currentText,
                    hook: currentPlatform === "x" ? x?.posts[0] : li?.hook,
                    creationId,
                    variantId: currentVariantId ?? null,
                    style: settings.style,
                    settings,
                    sourceUrl,
                    topic: analysis?.mainTopic,
                    hasImage: currentPlatform === "linkedin" && Boolean(image),
                  })
                }
              >
                Log as published
              </Button>
              <Button
                size="sm"
                variant="ghost"
                leading={<CalendarPlus className="size-3.5" />}
                disabled={meta.isSample || !currentText}
                onClick={() => setPlanFor({ platform: currentPlatform, text: currentText })}
              >
                Plan
              </Button>
              <div className="ml-auto flex items-center gap-1">
                <span className="mr-1 hidden text-[12px] text-muted sm:inline">Sounds like you?</span>
                <IconToggle
                  active={currentVariantId ? rated[currentVariantId] === "up" : false}
                  label="Good — more like this"
                  onClick={() => rate("up")}
                  disabled={meta.isSample}
                >
                  <ThumbsUp className="size-4" />
                </IconToggle>
                <IconToggle
                  active={currentVariantId ? rated[currentVariantId] === "down" : false}
                  label="Not quite — less like this"
                  onClick={() => setDownFor(downFor === currentVariantId ? null : (currentVariantId ?? null))}
                  disabled={meta.isSample}
                >
                  <ThumbsDown className="size-4" />
                </IconToggle>
              </div>
            </div>
            {meta.isSample ? (
              <p className="mt-2 text-[12px] leading-snug text-muted">
                Edits to a sample aren’t saved. Generate your own posts to log, plan or rate them.
              </p>
            ) : null}
            {approveOffer && approveOffer === currentVariantId ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage/40 bg-accent-soft/60 p-2.5 pl-3.5 animate-fade-in">
                <span className="flex items-center gap-2 text-[12.5px] text-ink-soft">
                  <Fingerprint className="size-3.5 text-primary" />
                  Sounds like you? Teach your Brand DNA with this post.
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setApproveOffer(null)}>
                    Not now
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      const pid = workspace.ensureProfile();
                      const added = workspace.addSamples(pid, [
                        { text: currentText, source: "approved", sourceLabel: "Approved in studio" },
                      ]);
                      setApproveOffer(null);
                      toast(added ? "Added to your Brand DNA samples" : "Already in your samples, or sample limit reached", added ? "success" : "info");
                    }}
                  >
                    Add as sample
                  </Button>
                </div>
              </div>
            ) : null}
            {downFor && downFor === currentVariantId ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-2.5 animate-fade-in">
                <span className="mr-1 text-[12px] text-muted">What’s off?</span>
                {["Doesn’t sound like me", "Too generic", "Too long", "Wrong angle", "Too salesy"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => rate("down", r)}
                    className="rounded-full border border-line px-2.5 py-1 text-[12px] text-ink-soft transition hover:border-primary hover:text-primary"
                  >
                    {r}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {report ? (
            <div className="@min-[640px]:sticky @min-[640px]:top-6 @min-[640px]:self-start">
              <ScorePanel
                report={report}
                canSeeSuggestions={canUse(plan, "scoring")}
                onUpgrade={() => openUpgrade("See exactly how to strengthen each post with content scoring suggestions — on Pro.")}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* These two stay mounted so a card in progress and paid-for hooks survive switching tabs. */}
      <div hidden={activeTab !== "visual"}>
        <QuoteCardStudio
          key={resultId}
          suggestion={result.visual}
          attached={Boolean(image)}
          canAttach={hasLi}
          onAttach={(url) => {
            setAttachment(url ? { resultId, url } : null);
            if (url) {
              showTab("linkedin");
              toast("Visual attached to your LinkedIn post");
            }
          }}
          onAttachedChange={(url) => setAttachment({ resultId, url })}
          imageGenAvailable={imageGenAvailable}
        />
      </div>
      <div hidden={activeTab !== "hooks"}>
        <HooksPanel
          key={currentVariantId}
          post={currentText}
          subject={currentPlatform === "x" ? (x ? xText(x).split(/\n\s*\n/).slice(1).join("\n\n") : "") : (li?.body ?? "")}
          platform={currentPlatform}
          target={targetLabel}
          fromVideo={analysis?.hooks ?? []}
          brand={brand}
          performance={performance}
          allowed={canUse(plan, "hookGenerator")}
          aiConfigured={aiConfigured}
          onUse={applyHook}
          onUpgrade={() => openUpgrade("Generate 8 alternative hooks for every post — on Pro.")}
        />
      </div>

      <LogPublishedDialog
        open={Boolean(logInitial)}
        onClose={() => setLogInitial(null)}
        initial={logInitial ?? undefined}
      />
      <PlanDialog target={planFor} creationId={creationId} onClose={() => setPlanFor(null)} />
    </div>
  );
}

function VariantPills({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) {
  if (items.length < 2) return null;
  return (
    <div role="group" aria-label="Variation" className="scrollbar-none mb-3 flex gap-1.5 overflow-x-auto sm:flex-wrap">
      {items.map((angle, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          aria-pressed={i === value}
          className={cn(
            "inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition",
            i === value ? "border-ink bg-ink text-[#f5f1e8]" : "border-line bg-surface text-ink-soft hover:border-line-strong",
          )}
        >
          <span className={cn("font-mono text-[11px]", i === value ? "text-sage-soft" : "text-faint")}>
            {String.fromCharCode(65 + i)}
          </span>
          <span className="truncate">{angle}</span>
        </button>
      ))}
    </div>
  );
}

function IconToggle({
  active,
  label,
  onClick,
  disabled,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-8 place-items-center rounded-lg transition disabled:opacity-40",
        active ? "bg-accent text-primary" : "text-muted hover:bg-cream hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function PlanDialog({
  target,
  creationId,
  onClose,
}: {
  target: { platform: TargetPlatform; text: string } | null;
  creationId: string | null;
  onClose: () => void;
}) {
  const toast = useToast();
  const id = useId();
  const [error, setError] = useState(false);
  const [when, setWhen] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    d.setHours(9, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      title="Plan this post"
      description="Adds it to your calendar as a reminder. Direct publishing isn’t connected yet, so you’ll post it yourself."
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!target) return;
          const date = new Date(when);
          if (Number.isNaN(date.getTime())) {
            setError(true);
            return;
          }
          workspace.planPost({ creationId, platform: target.platform, text: target.text, date: date.toISOString() });
          toast("Added to your calendar");
          onClose();
        }}
      >
        <Label htmlFor={`${id}-when`}>Date & time</Label>
        <Input
          id={`${id}-when`}
          type="datetime-local"
          value={when}
          onChange={(e) => {
            setWhen(e.target.value);
            setError(false);
          }}
          aria-invalid={error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error ? (
          <p id={`${id}-error`} role="alert" className="mt-1.5 text-[12.5px] text-danger">
            Pick a date and time first.
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add to calendar</Button>
        </div>
      </form>
    </Dialog>
  );
}

function EmptyOutputs() {
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface/50 p-6 sm:p-10">
      <div className="paper absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-md text-center">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-accent text-primary">
          <Sparkles className="size-6" />
        </div>
        <h2 className="font-display text-[30px] leading-tight">Your posts will appear here</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Drop in a video, check what the AI understood, then generate. You’ll get multiple LinkedIn and X variations you can
          edit inline, score, and copy in one click.
        </p>
      </div>
      <div className="relative mx-auto mt-8 grid max-w-lg gap-3 opacity-70" aria-hidden>
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center gap-3">
              <div className="size-9 rounded-full bg-cream" />
              <div className="space-y-1.5">
                <div className="h-2.5 w-28 rounded bg-cream" />
                <div className="h-2 w-16 rounded bg-cream" />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="h-2.5 w-[92%] rounded bg-cream" />
              <div className="h-2.5 w-[78%] rounded bg-cream" />
              <div className="h-2.5 w-[55%] rounded bg-cream" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GeneratingState({ brand, perf }: { brand: boolean; perf: boolean }) {
  const stages = [
    "Choosing the strongest angles",
    "Writing hooks that earn the click",
    brand ? "Applying your Brand DNA" : "Matching platform tone",
    perf ? "Leaning on what’s worked for you" : "Shaping LinkedIn and X formats",
    "Checking length and character limits",
  ];
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-soft sm:p-8">
      <div className="grid gap-8 @xl:grid-cols-[240px_minmax(0,1fr)]">
        <div>
          <p className="mb-4 font-display text-[24px] leading-tight">Writing your posts</p>
          <ProcessingSteps stages={stages} />
        </div>
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-2xl border border-line p-4">
              <div className="flex items-center gap-3">
                <div className="skeleton size-10 rounded-full" />
                <div className="space-y-1.5">
                  <div className="skeleton h-2.5 w-28" />
                  <div className="skeleton h-2 w-16" />
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="skeleton h-3 w-[90%]" />
                <div className="skeleton h-3 w-[75%]" />
                <div className="skeleton h-3 w-[82%]" />
                <div className="skeleton h-3 w-[40%]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
