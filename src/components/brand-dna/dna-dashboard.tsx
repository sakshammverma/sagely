"use client";

import type { ReactNode } from "react";
import { Check, MessageSquareQuote, Minus, Pencil, Quote, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Eyebrow } from "@/components/ui/primitives";
import type { BrandDNA, BrandProfile } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";
import { Locked } from "./locked";

function Section({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
        {hint ? <span className="text-[11.5px] text-faint">{hint}</span> : null}
      </div>
      {children}
    </Card>
  );
}

function Chips({ items, tone = "neutral", strike }: { items: string[]; tone?: "neutral" | "green" | "danger" | "sage"; strike?: boolean }) {
  if (!items.length) return <p className="text-[12.5px] text-faint">Nothing distinctive found yet.</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((w) => (
        <Badge key={w} tone={tone} className={cn("px-3 py-1 text-[12.5px]", strike && "line-through decoration-danger/50")}>
          {w}
        </Badge>
      ))}
    </div>
  );
}

function Meter({ value, left, right }: { value: number; left: string; right: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-2 flex justify-between text-[12px] font-medium">
        <span className={cn(v <= 50 ? "text-ink" : "text-muted")}>{left}</span>
        <span className={cn(v > 50 ? "text-ink" : "text-muted")}>{right}</span>
      </div>
      <div className="relative h-2 rounded-full bg-gradient-to-r from-accent via-cream to-accent">
        <div className="absolute inset-y-0 left-1/2 w-px bg-line-strong" aria-hidden />
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-primary shadow-[0_1px_4px_rgb(34_57_43/0.4)] transition-[left] duration-700 ease-[var(--ease-out-soft)]"
          style={{ left: `${v}%` }}
          aria-label={`${left} ${100 - v}% / ${right} ${v}%`}
        />
      </div>
    </div>
  );
}

const EMOJI_LABEL: Record<BrandDNA["emojiUsage"], string> = {
  none: "Never",
  minimal: "Rarely",
  moderate: "Sometimes",
  heavy: "Often",
};

export function DnaDashboard({
  profile,
  pro,
  onEdit,
}: {
  profile: BrandProfile;
  pro: boolean;
  onEdit: () => void;
}) {
  const dna = profile.dna!;

  return (
    <div className="space-y-4">
      {/* Identity hero */}
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="paper pointer-events-none absolute inset-0 opacity-50" aria-hidden />
        <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-accent/60 blur-3xl" aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>Your writing identity</Eyebrow>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-muted">
                v{profile.dnaVersion} · built from {profile.samplesAtAnalysis} samples
                {profile.dnaUpdatedAt ? ` · updated ${formatRelative(profile.dnaUpdatedAt)}` : ""}
              </span>
              <Button size="sm" variant="secondary" onClick={onEdit} leading={<Pencil className="size-3.5" />}>
                Edit
              </Button>
            </div>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <Quote className="mb-2 size-6 text-sage-soft" aria-hidden />
              <p className="font-display text-[26px] leading-[1.25] text-ink sm:text-[30px]">{dna.summary}</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface/80 p-5 backdrop-blur">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Personality</p>
              <p className="mt-1 font-display text-[28px] italic leading-tight text-primary">{dna.personality}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {dna.personalityTraits.map((t) => (
                  <Badge key={t} tone="green" className="px-3 py-1 text-[12px]">
                    {t}
                  </Badge>
                ))}
              </div>
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Tone</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dna.toneTags.map((t) => (
                    <Badge key={t} tone="outline">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Tone spectra + quick stats */}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Section title="Tone characteristics" hint="Where your writing sits on each spectrum">
          <div className="space-y-5">
            {dna.tone.map((t) => (
              <Meter key={`${t.left}-${t.right}`} value={t.value} left={t.left} right={t.right} />
            ))}
          </div>
        </Section>

        <Locked locked={!pro} title="Your full writing profile" description="See professionalism, emoji, CTA and hashtag habits with Pro.">
          <Section title="At a glance">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Professionalism" value={`${dna.professionalism}`} suffix="/100">
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full bg-sage" style={{ width: `${dna.professionalism}%` }} />
                </div>
              </Stat>
              <Stat label="Avg. sentence" value={`${Math.round(dna.sentenceStyle.averageWords)}`} suffix="words" />
              <Stat label="Emoji" value={EMOJI_LABEL[dna.emojiUsage]} />
              <Stat label="Personal stories" value={dna.personalExperience[0].toUpperCase() + dna.personalExperience.slice(1)} />
            </div>
            <div className="mt-4 rounded-xl bg-canvas p-3 text-[12.5px] leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">Hashtags: </span>
              {dna.hashtagPreference}
            </div>
          </Section>
        </Locked>
      </div>

      <Locked locked={!pro} title="Patterns, vocabulary & rules" description="Pro reveals your hooks, vocabulary, example sentences and the do’s and don’ts every post follows.">
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Hook patterns" hint="How you open">
              <ul className="space-y-2.5">
                {dna.hookPatterns.map((h, i) => (
                  <li key={h} className="flex gap-3 rounded-xl border border-line bg-canvas/60 p-3 text-[13px] leading-relaxed text-ink-soft">
                    <span className="font-display text-[20px] leading-none text-sage">{String(i + 1).padStart(2, "0")}</span>
                    {h}
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Writing patterns">
              <dl className="space-y-4 text-[13px] leading-relaxed">
                <Pattern label="Sentences">{dna.sentenceStyle.description}</Pattern>
                <Pattern label="Paragraphs">{dna.paragraphStyle}</Pattern>
                <Pattern label="Storytelling">{dna.storytelling}</Pattern>
                <Pattern label="Formatting">
                  <ul className="mt-1 space-y-1">
                    {dna.formatting.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className="mt-2 size-1 shrink-0 rounded-full bg-sage" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </Pattern>
                <Pattern label="Calls to action">
                  <ul className="mt-1 space-y-1">
                    {dna.ctaPatterns.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className="mt-2 size-1 shrink-0 rounded-full bg-sage" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </Pattern>
              </dl>
            </Section>
          </div>

          <Section title="Vocabulary">
            <div className="grid gap-6 md:grid-cols-3">
              <div>
                <p className="mb-2 text-[12px] font-medium text-primary">Words you favour</p>
                <Chips items={dna.vocabulary.favors} tone="green" />
              </div>
              <div>
                <p className="mb-2 text-[12px] font-medium text-danger">Words you avoid</p>
                <Chips items={dna.vocabulary.avoids} tone="danger" strike />
              </div>
              <div>
                <p className="mb-2 text-[12px] font-medium text-ink-soft">Signature phrases</p>
                <Chips items={dna.vocabulary.signaturePhrases.map((p) => `“${p}”`)} tone="neutral" />
              </div>
            </div>
          </Section>

          <Section title="In your own words" hint="Quoted from your samples">
            <div className="grid gap-3 md:grid-cols-2">
              {dna.exampleSentences.map((s) => (
                <figure key={s} className="flex gap-3 rounded-2xl bg-canvas p-4">
                  <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-sage" />
                  <blockquote className="font-display text-[19px] leading-snug text-ink">{s}</blockquote>
                </figure>
              ))}
            </div>
          </Section>

          <div className="grid gap-4 md:grid-cols-2">
            <Section title="Do">
              <ul className="space-y-2.5">
                {dna.dos.map((d) => (
                  <li key={d} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-soft">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent text-primary">
                      <Check className="size-3" />
                    </span>
                    {d}
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Don’t">
              <ul className="space-y-2.5">
                {dna.donts.map((d) => (
                  <li key={d} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-soft">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                      <X className="size-3" />
                    </span>
                    {d}
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>
      </Locked>
    </div>
  );
}

function Stat({ label, value, suffix, children }: { label: string; value: string; suffix?: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/50 p-3">
      <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-faint">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tracking-tight text-ink">
        {value}
        {suffix ? <span className="ml-1 text-[11.5px] font-normal text-muted">{suffix}</span> : null}
      </p>
      {children}
    </div>
  );
}

function Pattern({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[110px_1fr] sm:gap-4">
      <dt className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
        <Minus className="size-3 text-sage" />
        {label}
      </dt>
      <dd className="text-ink-soft">{children}</dd>
    </div>
  );
}
