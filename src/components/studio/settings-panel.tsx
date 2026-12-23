"use client";

import { useState } from "react";
import Link from "next/link";
import { Fingerprint, LineChart, Lock, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { ChipGroup, Disclosure, Segmented, Switch } from "@/components/ui/interactive";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { CTAS, EMOJI, LENGTHS, OBJECTIVES, STYLES } from "@/lib/options";
import { canUse, getPlan, type PlanId } from "@/lib/plans";
import type { BrandProfile, GenerationSettings, PerformanceContext, WritingStyle } from "@/lib/types";
import { useUpgrade } from "@/components/app/upgrade";
import { cn } from "@/lib/utils";

export function SettingsPanel({
  settings,
  onChange,
  plan,
  profile,
  perfContext,
  usePerf,
  onUsePerf,
  ready,
  waitingFor,
  generating,
  remaining,
  aiConfigured,
  hasResult,
  onGenerate,
}: {
  settings: GenerationSettings;
  onChange: (s: GenerationSettings) => void;
  plan: PlanId;
  profile: BrandProfile | null;
  perfContext: PerformanceContext | null;
  usePerf: boolean;
  onUsePerf: (v: boolean) => void;
  ready: boolean;
  /** Why generating has to wait, while the source is being read. */
  waitingFor: string | null;
  generating: boolean;
  remaining: number;
  aiConfigured: boolean | null;
  hasResult: boolean;
  onGenerate: () => void;
}) {
  const { open: openUpgrade } = useUpgrade();
  const p = getPlan(plan);
  const set = <K extends keyof GenerationSettings>(k: K, v: GenerationSettings[K]) => onChange({ ...settings, [k]: v });

  const hasDNA = Boolean(profile?.dna);
  const brandAllowed = canUse(plan, "brandVoiceGeneration");
  const stylesAllowed = canUse(plan, "allStyles");
  const perfAllowed = canUse(plan, "performanceGeneration");

  const [askedForBrand, setAskedForBrand] = useState(false);

  const pickStyle = (v: WritingStyle) => {
    const meta = STYLES.find((s) => s.value === v);
    if (v === "brand") {
      if (!brandAllowed) return openUpgrade("Write every post in your own voice with Brand DNA — available on Pro.");
      if (!hasDNA) return setAskedForBrand(true);
    } else if (meta?.pro && !stylesAllowed) {
      return openUpgrade(`The ${meta.label} style is part of Pro, along with Brand DNA and content scoring.`);
    }
    setAskedForBrand(false);
    set("style", v);
  };

  const styleOptions = STYLES.filter((s) => s.value !== "founder" || stylesAllowed).map((s) => ({
    value: s.value,
    label: s.label,
    locked: s.value === "brand" ? !brandAllowed : Boolean(s.pro) && !stylesAllowed,
  }));

  const disabledReason =
    waitingFor ??
    (!ready
      ? "Add a source first"
      : aiConfigured === false
        ? "AI generation isn’t available right now"
        : remaining <= 0
          ? "Monthly limit reached"
          : null);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-xl bg-accent text-primary">
          <Wand2 className="size-4" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold">Generate</h2>
          <p className="text-[12.5px] text-muted">Smart defaults — tweak only what you need</p>
        </div>
      </div>

      <div className="space-y-5">
        <div>
          <GroupLabel>Platform</GroupLabel>
          <Segmented
            stretch
            value={settings.platform}
            onChange={(v) => set("platform", v)}
            ariaLabel="Target platform"
            options={[
              { value: "linkedin", label: "LinkedIn", icon: <LinkedInIcon className="size-3.5 text-linkedin" /> },
              { value: "x", label: "X", icon: <XIcon className="size-3 text-x" /> },
              { value: "both", label: "Both" },
            ]}
          />
        </div>

        <div>
          <GroupLabel>Writing style</GroupLabel>
          <ChipGroup value={settings.style} onChange={pickStyle} options={styleOptions} ariaLabel="Writing style" />
          {settings.style === "brand" && hasDNA ? (
            <p className="mt-2 flex items-center gap-1.5 text-[12px] text-primary">
              <Fingerprint className="size-3.5" />
              Writing as <span className="font-medium">{profile?.dna?.personality}</span> · {profile?.name}
            </p>
          ) : !hasDNA && askedForBrand ? (
            <p role="alert" className="mt-2 rounded-xl border border-warn/25 bg-warn-soft/50 px-3 py-2 text-[12.5px] leading-snug text-ink-soft">
              My Brand Voice needs a Brand DNA first.{" "}
              <Link href="/app/brand-dna" className="font-medium text-primary underline underline-offset-2">
                Set up your Brand DNA
              </Link>{" "}
              from a few posts you’ve written, then pick it here.
            </p>
          ) : !hasDNA ? (
            <p className="mt-2 text-[12px] text-muted">
              <Link href="/app/brand-dna" className="font-medium text-primary hover:underline">
                Set up your Brand DNA
              </Link>{" "}
              so posts sound like you, not like AI.
            </p>
          ) : (
            <p className="mt-2 text-[12px] text-muted">{STYLES.find((s) => s.value === settings.style)?.description}</p>
          )}
        </div>

        <div>
          <GroupLabel>Objective</GroupLabel>
          <ChipGroup value={settings.objective} onChange={(v) => set("objective", v)} options={OBJECTIVES} ariaLabel="Objective" />
        </div>

        <PerformanceToggle
          allowed={perfAllowed}
          context={perfContext}
          value={usePerf}
          onChange={onUsePerf}
          onUpgrade={() => openUpgrade("Let your own results shape every new post with performance-informed generation — on Pro.")}
        />

        <Disclosure title="Advanced options" description="Length, emoji, CTA, hashtags, thread format">
          <div className="space-y-4">
            <Row label="Length">
              <Segmented size="sm" value={settings.length} onChange={(v) => set("length", v)} options={LENGTHS} ariaLabel="Length" />
            </Row>
            <Row label="Emoji">
              <Segmented size="sm" value={settings.emoji} onChange={(v) => set("emoji", v)} options={EMOJI} ariaLabel="Emoji" />
            </Row>
            <Row label="Call to action">
              <Segmented size="sm" value={settings.cta} onChange={(v) => set("cta", v)} options={CTAS} ariaLabel="Call to action" />
            </Row>
            {settings.platform !== "linkedin" ? (
              <Row label="X format">
                <Segmented
                  size="sm"
                  value={settings.xFormat}
                  onChange={(v) => set("xFormat", v)}
                  ariaLabel="X format"
                  options={[
                    { value: "single", label: "Single post" },
                    { value: "thread", label: "Thread" },
                  ]}
                />
              </Row>
            ) : null}
            <Row label="Variations">
              <Segmented
                size="sm"
                value={String(settings.variations) as "1"}
                ariaLabel="Variations"
                onChange={(v) => {
                  const n = Number(v);
                  if (n > p.maxVariations) return openUpgrade(`Up to ${n} variations per platform is part of Pro.`);
                  set("variations", n);
                }}
                options={["1", "2", "3", "4"].map((n) => ({
                  value: n as "1",
                  locked: Number(n) > p.maxVariations,
                  label: (
                    <span className="inline-flex items-center gap-1">
                      {n}
                      {Number(n) > p.maxVariations ? (
                        <>
                          <Lock className="size-2.5 opacity-60" />
                          <span className="sr-only">(Pro)</span>
                        </>
                      ) : null}
                    </span>
                  ),
                }))}
              />
            </Row>
            <Row label="Source is">
              <Segmented
                size="sm"
                value={settings.ownership ?? "mine"}
                onChange={(v) => set("ownership", v)}
                ariaLabel="Source is"
                options={[
                  { value: "mine", label: "My content" },
                  { value: "other", label: "Someone else’s", hint: "Writes commentary that credits the creator" },
                ]}
              />
            </Row>
            <Switch
              checked={settings.includeHashtags}
              onChange={(v) => set("includeHashtags", v)}
              label="LinkedIn hashtags"
              description="Up to 3 relevant tags. Never on X."
            />
          </div>
        </Disclosure>
      </div>

      <div className="mt-6">
        <Button
          size="lg"
          className="w-full"
          onClick={onGenerate}
          loading={generating}
          disabled={Boolean(disabledReason)}
          leading={!generating ? <Sparkles className="size-4" /> : null}
        >
          {generating ? "Writing your posts…" : hasResult ? "Regenerate" : "Generate posts"}
        </Button>
        <p className="mt-2 text-center text-[12px] text-muted">
          {disabledReason ? (
            remaining <= 0 ? (
              <>
                You’ve used all {p.generationsPerMonth} repurposes this month.{" "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => openUpgrade()}>
                  Upgrade
                </button>
              </>
            ) : (
              disabledReason
            )
          ) : (
            <>
              {remaining} of {p.generationsPerMonth} repurposes left this month
            </>
          )}
        </p>
      </div>
    </Card>
  );
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-[13px] font-medium text-ink-soft">{children}</p>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="text-[13px] font-medium text-ink-soft">{label}</span>
      {children}
    </div>
  );
}

function PerformanceToggle({
  allowed,
  context,
  value,
  onChange,
  onUpgrade,
}: {
  allowed: boolean;
  context: PerformanceContext | null;
  value: boolean;
  onChange: (v: boolean) => void;
  onUpgrade: () => void;
}) {
  const available = Boolean(context);
  return (
    <div className={cn("rounded-2xl border p-3.5", value && allowed && available ? "border-sage/50 bg-accent-soft/50" : "border-line bg-canvas/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex gap-2.5">
          <LineChart className="mt-0.5 size-4 shrink-0 text-sage" />
          <div>
            <p className="flex items-center gap-1.5 text-[13.5px] font-medium text-ink">
              Learn from my results {!allowed ? <Badge tone="green" className="px-1.5 py-0 text-[9.5px] uppercase">Pro</Badge> : null}
            </p>
            <p className="mt-0.5 text-[12px] leading-snug text-muted">
              {!available
                ? "Log 5+ published posts with metrics and we’ll steer hooks, formats and styles toward what works for you."
                : `Using patterns from ${context!.sampleSize} of your posts${
                    context!.bestHookCategories[0] ? ` · best hooks: ${context!.bestHookCategories[0].toLowerCase()}` : ""
                  }`}
            </p>
            {!available ? (
              <Link href="/app/performance" className="-mb-1 inline-flex min-h-8 items-center text-[12px] font-medium text-primary hover:underline">
                Track a post →
              </Link>
            ) : null}
          </div>
        </div>
        {available ? (
          allowed ? (
            <Switch checked={value} onChange={onChange} ariaLabel="Learn from my results" />
          ) : (
            <Button size="sm" variant="soft" onClick={onUpgrade}>
              Unlock
            </Button>
          )
        ) : null}
      </div>
    </div>
  );
}
