import { Check, FileText, Fingerprint, Globe, X as XMark } from "lucide-react";
import { Reveal } from "@/components/ui/interactive";
import { LinkedInIcon } from "@/components/ui/platform-icons";
import { ExampleTag, Section, SectionHeading } from "./section";

const SOURCES = [
  {
    icon: FileText,
    title: "Upload or paste past posts",
    body: "TXT, PDF, DOCX or CSV exports, or paste posts in bulk.",
  },
  {
    icon: Globe,
    title: "Point to your website",
    body: "We read publicly available writing on the page you share.",
  },
  {
    icon: LinkedInIcon,
    title: "Connect LinkedIn",
    body: "Official sign-in for your profile. We tell you exactly what LinkedIn shares, and what it doesn’t.",
  },
];

const TONE = [
  { left: "Formal", right: "Casual", value: 72 },
  { left: "Reserved", right: "Bold", value: 64 },
  { left: "Analytical", right: "Emotional", value: 38 },
  { left: "Serious", right: "Playful", value: 30 },
];

export function BrandDnaShowcase() {
  return (
    <Section id="brand-dna">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <SectionHeading
            eyebrow="Brand DNA"
            title={
              <>
                It should sound like <span className="italic text-wine">you wrote it.</span>
              </>
            }
            description="Sagely studies your past writing — your hooks, rhythm, vocabulary, how you use stories and emojis — and builds a writing identity that every future post follows."
          />

          <Reveal className="mt-10 space-y-3" delay={100}>
            {SOURCES.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="flex gap-4 rounded-2xl border border-line bg-surface/70 p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <Icon className="size-[18px]" />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-semibold text-ink">{s.title}</p>
                    <p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{s.body}</p>
                  </div>
                </div>
              );
            })}
          </Reveal>

          <Reveal delay={180}>
            <p className="mt-6 text-[13.5px] leading-relaxed text-muted">
              Use <span className="font-medium text-ink">Test my voice</span> to compare generic AI output with your
              personalised version side by side, and refine your profile any time. It sharpens as you add samples
              and rate drafts.
            </p>
          </Reveal>
        </div>

        <Reveal delay={120} className="relative">
          <div className="rounded-[28px] border border-line bg-surface p-6 shadow-float sm:p-8">
            <div className="mb-4 flex sm:absolute sm:right-4 sm:top-4 sm:mb-0">
              <ExampleTag />
            </div>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary text-[#dce6d8]">
                <Fingerprint className="size-5" />
              </span>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Writing personality</p>
                <p className="font-display text-[28px] leading-tight text-ink">The Candid Operator</p>
              </div>
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
              Opens with a hard number, then admits the mistake behind it. Short sentences, one idea per line, ends on a
              question to peers. Almost no emojis.
            </p>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Tone</p>
                <ul className="space-y-3">
                  {TONE.map((t) => (
                    <li key={t.left}>
                      <div className="flex justify-between text-[11.5px] text-muted">
                        <span>{t.left}</span>
                        <span>{t.right}</span>
                      </div>
                      <div className="relative mt-1.5 h-1.5 rounded-full bg-cream">
                        <span
                          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary shadow-soft"
                          style={{ left: `${t.value}%` }}
                        />
                        <span className="absolute inset-y-0 left-0 rounded-full bg-sage/40" style={{ width: `${t.value}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Hook patterns</p>
                <ul className="space-y-2">
                  {["Number → admission", "“I was wrong about…”", "Two-line contrast"].map((h) => (
                    <li key={h} className="rounded-xl bg-canvas px-3 py-2 text-[12.5px] font-medium text-ink-soft">
                      {h}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-accent-soft p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">Do</p>
                <ul className="mt-2 space-y-1.5 text-[12.5px] text-ink-soft">
                  {["Lead with a specific number", "Name the mistake plainly", "End with a peer question"].map((d) => (
                    <li key={d} className="flex gap-1.5">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-danger-soft/60 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-danger">Don’t</p>
                <ul className="mt-2 space-y-1.5 text-[12.5px] text-ink-soft">
                  {["“Game-changer”, “unlock”", "More than 3 hashtags", "Motivational sign-offs"].map((d) => (
                    <li key={d} className="flex gap-1.5">
                      <XMark className="mt-0.5 size-3.5 shrink-0 text-danger" />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Generic vs your voice */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-dashed border-line-strong bg-canvas p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Generic AI</p>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
                In today’s fast-paced startup world, building an audience is a game-changer. Here are 3 key lessons I
                learned about growth! 🚀🔥
              </p>
            </div>
            <div className="rounded-2xl border border-primary/30 bg-surface p-5 shadow-soft">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">Your Brand DNA</p>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink">
                40,000 followers. 11 customers.
                <br />I was optimising for the wrong number for two years. Here’s what I’d do differently.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
