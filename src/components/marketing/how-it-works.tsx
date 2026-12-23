import { Link2, ScanText, PenLine } from "lucide-react";
import { Reveal } from "@/components/ui/interactive";
import { Section, SectionHeading } from "./section";

const STEPS = [
  {
    icon: Link2,
    title: "Drop a link",
    body: "Paste a YouTube video, Short or Instagram Reel. No transcript available? Paste it or upload a caption file instead.",
    detail: "youtube.com/watch?v=…",
  },
  {
    icon: ScanText,
    title: "Let AI understand your content",
    body: "Sagely pulls out the main idea, key takeaways, quotable lines, hooks and who it’s for, before writing a single word.",
    detail: "Topic · Takeaways · Quotes · Hooks",
  },
  {
    icon: PenLine,
    title: "Generate, customise, publish",
    body: "Get several platform-native LinkedIn and X variations in your voice. Edit inline, score them, copy, save or plan them.",
    detail: "LinkedIn · X thread · Quote card",
  },
];

export function HowItWorks() {
  return (
    <Section id="how">
      <SectionHeading
        eyebrow="How it works"
        title={
          <>
            From video to post in <span className="italic text-wine">under a minute.</span>
          </>
        }
        description="No prompts to write, no settings to wrestle with. Sensible defaults get you to a first draft fast, and the controls are there when you want them."
      />

      <ol className="mt-14 grid gap-5 md:grid-cols-3">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <Reveal as="li" key={step.title} delay={i * 110} className="group relative">
              <div className="h-full rounded-[var(--radius-card)] border border-line bg-surface p-7 shadow-soft transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span className="font-display text-[44px] leading-none text-cream-deep" aria-hidden>
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-7 text-[19px] font-semibold tracking-[-0.01em] text-ink">{step.title}</h3>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">{step.body}</p>
                <p className="mt-6 inline-flex rounded-full bg-canvas px-3 py-1 font-mono text-[11px] text-ink-soft">
                  {step.detail}
                </p>
              </div>
            </Reveal>
          );
        })}
      </ol>
    </Section>
  );
}
