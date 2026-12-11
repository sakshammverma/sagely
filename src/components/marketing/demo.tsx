"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { Segmented } from "@/components/ui/interactive";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { LinkedInIcon, SourceIcon, XIcon } from "@/components/ui/platform-icons";
import { SAMPLES, type SampleSource } from "@/lib/sample-content";
import { cn } from "@/lib/utils";
import { LinkedInCard, QuoteCardVisual, SampleThumb, XCard } from "./post-cards";
import { ExampleTag, Section, SectionHeading } from "./section";

type Phase = "idle" | "processing" | "done";
type Tab = "linkedin" | "x" | "quote" | "hooks";

const STEPS = ["Reading transcript", "Finding key insights", "Writing in your voice"];

export function Demo() {
  const [sampleKey, setSampleKey] = useState(SAMPLES[0].key);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState<Tab>("linkedin");
  const [variant, setVariant] = useState(0);
  const [copied, setCopied] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const autoPlayed = useRef(false);

  const sample = SAMPLES.find((s) => s.key === sampleKey) ?? SAMPLES[0];

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function run() {
    clearTimers();
    setPhase("processing");
    setStep(0);
    setVariant(0);
    setTab("linkedin");
    STEPS.forEach((_, i) => {
      timers.current.push(setTimeout(() => setStep(i + 1), 850 * (i + 1)));
    });
    timers.current.push(setTimeout(() => setPhase("done"), 850 * STEPS.length + 250));
  }

  // Play once automatically when the demo scrolls into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!autoPlayed.current && entries.some((e) => e.isIntersecting)) {
          autoPlayed.current = true;
          run();
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function choose(key: string) {
    if (key === sampleKey) return;
    setSampleKey(key);
    clearTimers();
    setPhase("idle");
    setStep(0);
  }

  function copyCurrent() {
    const text =
      tab === "linkedin"
        ? (() => {
            const v = sample.result.linkedin[Math.min(variant, sample.result.linkedin.length - 1)];
            return `${v.hook}\n\n${v.body}`;
          })()
        : tab === "x"
          ? sample.result.x[Math.min(variant, sample.result.x.length - 1)].posts.join("\n\n")
          : tab === "hooks"
            ? sample.hooks.join("\n")
            : (sample.result.visual?.headline ?? "");
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => {},
    );
  }

  const variantCount = tab === "linkedin" ? sample.result.linkedin.length : tab === "x" ? sample.result.x.length : 1;

  return (
    <Section id="demo" className="bg-[#f0ebdf]/60">
      <SectionHeading
        eyebrow="Interactive demo"
        title={
          <>
            Watch one video become <span className="italic text-wine">a week of posts.</span>
          </>
        }
        description="Pick a source and run it. These are hand-written samples from fictional creators, showing the kind of output Sagely aims for."
      />

      <div ref={rootRef} className="mt-12 grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        {/* Input column */}
        <div className="flex flex-col gap-4">
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-soft sm:p-5">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">1 · Choose a source</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Sample source">
              {SAMPLES.map((s) => (
                <SourceOption key={s.key} sample={s} active={s.key === sampleKey} onClick={() => choose(s.key)} />
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-soft sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">2 · Understand</p>
              <Button
                size="sm"
                onClick={run}
                disabled={phase === "processing"}
                leading={phase === "done" ? <RotateCcw className="size-3.5" /> : <Wand2 className="size-3.5" />}
              >
                {phase === "done" ? "Run again" : phase === "processing" ? "Transforming…" : "Transform"}
              </Button>
            </div>

            <ol className="mt-4 space-y-2.5">
              {STEPS.map((label, i) => {
                const done = phase === "done" || step > i;
                const active = phase === "processing" && step === i;
                return (
                  <li key={label} className="flex items-center gap-3 text-[13.5px]">
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full border transition-all duration-300",
                        done && "border-primary bg-primary text-[#fbfaf5]",
                        active && "border-sage bg-accent text-primary",
                        !done && !active && "border-line text-faint",
                      )}
                    >
                      {done ? <Check className="size-3.5" /> : active ? <Loader2 className="size-3.5 animate-spin" /> : <span className="text-[10.5px]">{i + 1}</span>}
                    </span>
                    <span className={cn("transition-colors", done || active ? "text-ink" : "text-faint")}>{label}</span>
                  </li>
                );
              })}
            </ol>

            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-out-soft)]",
                phase === "idle" || (phase === "processing" && step < 2) ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
              )}
            >
              <div className="overflow-hidden">
                <div className="mt-5 space-y-4 border-t border-line pt-5">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Main topic</p>
                    <p className="mt-1 text-[14px] font-medium leading-snug text-ink">{sample.analysis.mainTopic}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Key takeaways</p>
                    <ul className="mt-1.5 space-y-1.5">
                      {sample.analysis.keyTakeaways.slice(0, 3).map((t) => (
                        <li key={t} className="flex gap-2 text-[13px] leading-snug text-ink-soft">
                          <span className="mt-[7px] size-1 shrink-0 rounded-full bg-sage" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="green">{sample.analysis.tone}</Badge>
                    <Badge tone="neutral">For: {sample.analysis.targetAudience}</Badge>
                  </div>
                  <blockquote className="border-l-2 border-wine/60 pl-3 font-display text-[18px] italic leading-snug text-ink">
                    “{sample.analysis.quotes[0]}”
                  </blockquote>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Output column */}
        <div className="relative flex min-h-[560px] flex-col rounded-[var(--radius-card)] border border-line bg-surface shadow-lift">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <Segmented<Tab>
              size="sm"
              value={tab}
              onChange={(t) => {
                setTab(t);
                setVariant(0);
              }}
              ariaLabel="Output type"
              options={[
                { value: "linkedin", label: "LinkedIn", icon: <LinkedInIcon className="size-3.5 text-linkedin" /> },
                { value: "x", label: "X", icon: <XIcon className="size-3 text-x" /> },
                { value: "quote", label: "Quote card" },
                { value: "hooks", label: "Hooks" },
              ]}
            />
            <ExampleTag>Sample output · fictional creator</ExampleTag>
          </div>

          <div className="relative flex-1 p-4 sm:p-6">
            {phase !== "done" ? (
              <OutputPlaceholder phase={phase} onRun={run} />
            ) : (
              <div key={`${sampleKey}-${tab}-${variant}`} className="animate-fade-up">
                {variantCount > 1 ? (
                  <div className="mb-4 flex items-center gap-2">
                    {Array.from({ length: variantCount }).map((_, i) => {
                      const angle =
                        tab === "linkedin" ? sample.result.linkedin[i].angle : sample.result.x[i].angle;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setVariant(i)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-[12px] font-medium transition",
                            variant === i
                              ? "border-ink bg-ink text-[#f5f1e8]"
                              : "border-line text-ink-soft hover:border-line-strong",
                          )}
                        >
                          V{i + 1} · {angle}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {tab === "linkedin" ? (
                  (() => {
                    const v = sample.result.linkedin[Math.min(variant, sample.result.linkedin.length - 1)];
                    return (
                      <LinkedInCard
                        author={sample.creator.split(" · ")[0].replace("@", "")}
                        hook={v.hook}
                        body={v.body}
                        hashtags={v.hashtags}
                        className="mx-auto max-w-[560px] shadow-soft"
                      />
                    );
                  })()
                ) : tab === "x" ? (
                  (() => {
                    const v = sample.result.x[Math.min(variant, sample.result.x.length - 1)];
                    const name = sample.creator.split(" · ")[0].replace("@", "");
                    return (
                      <XCard
                        author={name}
                        handle={`@${name.toLowerCase().replace(/[^a-z]/g, "")}`}
                        posts={v.posts}
                        className="mx-auto max-w-[520px] shadow-soft"
                      />
                    );
                  })()
                ) : tab === "quote" && sample.result.visual ? (
                  <div className="mx-auto max-w-[420px]">
                    <QuoteCardVisual
                      headline={sample.result.visual.headline}
                      attribution={sample.result.visual.supportingText}
                    />
                    <p className="mt-4 text-center text-[12.5px] leading-relaxed text-muted">
                      <Sparkles className="mr-1 inline size-3.5 text-sage" />
                      Why this visual: {sample.result.visual.rationale}
                    </p>
                  </div>
                ) : (
                  <ul className="mx-auto max-w-[560px] divide-y divide-line rounded-2xl border border-line">
                    {sample.hooks.map((h, i) => (
                      <li key={h} className="flex items-start gap-3 px-4 py-3">
                        <span className="mt-0.5 font-mono text-[11px] text-faint">{String(i + 1).padStart(2, "0")}</span>
                        <span className="text-[14px] leading-snug text-ink">{h}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {phase === "done" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
              <p className="text-[12px] text-muted">In the studio you can edit, score, regenerate and save every variation.</p>
              <Button variant="secondary" size="sm" onClick={copyCurrent} leading={copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}>
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

function SourceOption({ sample, active, onClick }: { sample: SampleSource; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "group flex flex-col gap-2.5 rounded-2xl border p-2 text-left transition-all duration-200",
        active ? "border-primary bg-accent-soft shadow-[0_0_0_3px_rgb(220_230_216/0.9)]" : "border-line hover:border-line-strong",
      )}
    >
      <SampleThumb sample={sample} size="sm" className="aspect-[16/10]" />
      <span className="flex items-center gap-1.5 px-1 pb-0.5 text-[12px] font-medium text-ink">
        <SourceIcon platform={sample.platform} className="size-3.5" />
        {sample.kindLabel}
      </span>
    </button>
  );
}

function OutputPlaceholder({ phase, onRun }: { phase: Phase; onRun: () => void }) {
  if (phase === "idle") {
    return (
      <div className="flex h-full min-h-[440px] flex-col items-center justify-center text-center">
        <span className="grid size-12 place-items-center rounded-2xl border border-line bg-canvas text-sage">
          <Wand2 className="size-5" />
        </span>
        <p className="mt-4 text-[15px] font-semibold text-ink">Ready when you are</p>
        <p className="mt-1 max-w-xs text-[13px] text-muted">Press Transform to see the source turned into posts.</p>
        <Button className="mt-5" size="sm" onClick={onRun} leading={<Wand2 className="size-3.5" />}>
          Transform
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4" aria-busy>
      <div className="flex items-center gap-3">
        <div className="skeleton size-9 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3 w-32" />
          <div className="skeleton h-2.5 w-48" />
        </div>
      </div>
      <div className="skeleton h-4 w-[85%]" />
      <div className="skeleton h-4 w-[60%]" />
      <div className="space-y-2.5 pt-2">
        {[92, 78, 88, 64, 82, 50].map((w, i) => (
          <div key={i} className="skeleton h-3" style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}
