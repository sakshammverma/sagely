"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Fingerprint, Lock, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useUpgrade } from "@/components/app/upgrade";
import { Segmented } from "@/components/ui/interactive";
import { Card, Eyebrow, Skeleton } from "@/components/ui/primitives";
import { LinkButton } from "@/components/ui/button";
import { canUse } from "@/lib/plans";
import { useActiveProfile, useHydrated, useWorkspace, workspace } from "@/lib/store";
import type { BrandProfile } from "@/lib/types";
import { cn, uid } from "@/lib/utils";
import { AnalyzeCallout, AnalyzeError, AnalyzingCard, useAnalyze } from "./analyze-panel";
import { DnaDashboard } from "./dna-dashboard";
import { DnaEditor } from "./dna-editor";
import { ProfileSwitcher } from "./profile-switcher";
import { ReviewDialog, type QueuedBatch, type ReviewBatch } from "./review-dialog";
import { RulesCard } from "./rules-card";
import { SAMPLES_ID, SamplesManager } from "./samples-manager";
import { SampleSources } from "./sources";
import { TestVoice } from "./test-voice";

export function BrandDnaWorkspace() {
  const hydrated = useHydrated();
  const ws = useWorkspace();
  const profile = useActiveProfile();
  // Imports waiting for review. Held here with their profile, so one that finishes after you switch
  // profile (or while another is open) still reaches the right place.
  const [batches, setBatches] = useState<QueuedBatch[]>([]);
  const queue = (profileId: string) => (batch: ReviewBatch) => {
    if (workspace.get().brandProfiles.some((p) => p.id === profileId)) {
      setBatches((q) => [...q, { id: uid("batch"), profileId, batch }]);
    }
  };

  function closeReview() {
    setBatches((q) => q.slice(1));
    // The control that opened the review may be gone or disabled by now.
    setTimeout(() => {
      if (document.activeElement === document.body) document.getElementById(SAMPLES_ID)?.focus({ preventScroll: true });
    });
  }

  // Every workspace has at least one brand profile.
  useEffect(() => {
    if (hydrated && ws.brandProfiles.length === 0) workspace.ensureProfile();
  }, [hydrated, ws.brandProfiles.length]);

  return (
    <>
      <PageHeader
        eyebrow={<Eyebrow>Personal brand intelligence</Eyebrow>}
        title="Brand DNA"
        description="Your writing identity, learned from your own posts. Everything Sagely writes in “My Brand Voice” starts here."
        actions={profile ? <ProfileSwitcher active={profile} /> : null}
      />
      {!hydrated || !profile ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-[var(--radius-card)]" />
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-72 rounded-[var(--radius-card)]" />
            <Skeleton className="h-72 rounded-[var(--radius-card)]" />
            <Skeleton className="h-72 rounded-[var(--radius-card)]" />
          </div>
        </div>
      ) : (
        <ProfileView key={profile.id} profile={profile} onReview={queue(profile.id)} />
      )}
      <ReviewDialog queued={batches[0] ?? null} onClose={closeReview} />
    </>
  );
}

type Tab = "identity" | "test" | "samples";

function ProfileView({ profile, onReview }: { profile: BrandProfile; onReview: (b: ReviewBatch) => void }) {
  const ws = useWorkspace();
  const pro = canUse(ws.plan, "persistentDNA");
  const { open: openUpgrade } = useUpgrade();
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("identity");
  const analyze = useAnalyze(profile.id);
  const running = analyze.state.status === "running";

  const analysisBlock = analyze.state.status === "running" ? (
    <AnalyzingCard startedAt={analyze.state.startedAt} refine={analyze.state.refine} />
  ) : analyze.state.status === "error" ? (
    <AnalyzeError message={analyze.state.error} code={analyze.state.code} onRetry={analyze.run} />
  ) : (
    <AnalyzeCallout profile={profile} onAnalyze={analyze.run} />
  );

  /* ── Onboarding (no DNA yet) ── */
  if (!profile.dna) {
    return (
      <div className="space-y-6">
        <OnboardingHero samples={profile.samples.length} />
        {running ? null : <SampleSources profile={profile} onReview={onReview} />}
        {analysisBlock}
        {running ? null : <SamplesManager profile={profile} />}
      </div>
    );
  }

  /* ── Dashboard ── */
  return (
    <div className="space-y-5">
      {analysisBlock}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          ariaLabel="Brand DNA sections"
          options={[
            { value: "identity", label: "Identity" },
            { value: "test", label: "Test my voice" },
            { value: "samples", label: `Samples · ${profile.samples.length}` },
          ]}
        />
        <VoiceInGenerationChip pro={pro} />
      </div>

      {/* Hidden rather than unmounted, so drafts, results and running imports survive a look at another section. */}
      <div hidden={tab !== "identity"} className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <DnaDashboard
          profile={profile}
          pro={pro}
          // Edits made now would be overwritten when the analysis finishes.
          editDisabled={running}
          onEdit={() => (pro ? setEditing(true) : openUpgrade("Editing your Brand DNA is part of Pro."))}
        />
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <RulesCard profile={profile} />
          <FeedbackLoopCard profile={profile} />
        </div>
      </div>

      <div hidden={tab !== "test"}>
        <TestVoice profile={profile} />
      </div>

      <div hidden={tab !== "samples"} className="space-y-5">
        <SampleSources profile={profile} onReview={onReview} compact />
        <SamplesManager profile={profile} />
      </div>

      <DnaEditor profile={profile} open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function OnboardingHero({ samples }: { samples: number }) {
  const step = samples >= 3 ? 2 : 1;
  const steps = ["Add your writing", "Analyse your voice", "Write in your voice"];
  return (
    <Card className="relative overflow-hidden p-6 sm:p-8">
      <div className="paper pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 -right-10 size-72 rounded-full bg-accent/70 blur-3xl" aria-hidden />
      <div className="relative grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-primary text-surface shadow-lift">
            <Fingerprint className="size-6" />
          </div>
          <h2 className="font-display text-[34px] leading-[1.08] text-ink sm:text-[40px]">
            Teach Sagely how <em className="text-primary">you</em> write.
          </h2>
          <p className="mt-3 max-w-lg text-[14.5px] leading-relaxed text-muted">
            Add a handful of posts you’re proud of. We’ll map your hooks, rhythm, vocabulary and structure into a Brand DNA, so new posts sound like you, not like AI.
          </p>
        </div>
        <ol className="space-y-3">
          {steps.map((s, i) => {
            const n = i + 1;
            const done = n < step;
            const current = n === step;
            return (
              <li
                key={s}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border p-3.5 transition",
                  current ? "border-primary/30 bg-surface shadow-soft" : "border-line bg-surface/60",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold",
                    done ? "bg-primary text-surface" : current ? "bg-accent text-primary" : "bg-cream text-faint",
                  )}
                >
                  {n}
                </span>
                <span className={cn("text-[13.5px] font-medium", current || done ? "text-ink" : "text-faint")}>{s}</span>
                {n === 1 ? <span className="ml-auto text-[12px] tabular-nums text-muted">{Math.min(samples, 3)}/3</span> : null}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

function VoiceInGenerationChip({ pro }: { pro: boolean }) {
  const { open } = useUpgrade();
  if (pro) {
    return (
      <Link
        href="/app/create"
        className="group inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent-soft px-3.5 py-1.5 text-[12.5px] font-medium text-primary transition hover:bg-accent"
      >
        <Sparkles className="size-3.5" />
        “My Brand Voice” is on in Create Post
        <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={() => open("Write every repurposed post in your own voice with Pro.")}
      className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-ink-soft transition hover:border-sage"
    >
      <Lock className="size-3.5 text-sage" />
      Use your voice in every post — Pro
    </button>
  );
}

function FeedbackLoopCard({ profile }: { profile: BrandProfile }) {
  const ws = useWorkspace();
  const mine = ws.feedback.filter((f) => f.profileId === profile.id);
  const up = mine.filter((f) => f.rating === "up").length;
  const down = mine.length - up;
  const approved = profile.samples.filter((s) => s.source === "approved").length;
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-[14px] font-semibold text-ink">Gets sharper over time</h2>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
        Rate drafts in Create Post and approve the ones you publish. Each refinement folds that feedback back into your DNA.
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Liked", value: up },
          { label: "Rejected", value: down },
          { label: "Approved", value: approved },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-canvas py-3">
            <p className="text-[18px] font-semibold tabular-nums text-ink">{s.value}</p>
            <p className="text-[11px] text-muted">{s.label}</p>
          </div>
        ))}
      </div>
      {mine.length === 0 ? (
        <LinkButton href="/app/create" variant="secondary" size="sm" className="mt-4 w-full">
          Create a post
        </LinkButton>
      ) : (
        <p className="mt-3 text-center text-[12.5px] text-muted">
          {mine.length} rating{mine.length === 1 ? "" : "s"} collected
        </p>
      )}
    </Card>
  );
}
