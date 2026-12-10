import {
  AudioLines,
  BarChart3,
  CalendarDays,
  Fingerprint,
  Gauge,
  ImageIcon,
  Library,
  Magnet,
  PenLine,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/ui/interactive";
import { Section, SectionHeading } from "./section";

type Feature = { icon: LucideIcon; title: string; body: string; soon?: boolean };

const PRIMARY: Feature[] = [
  {
    icon: Wand2,
    title: "AI-powered transformation",
    body: "Understands the argument, the story and the quotable moments of a video, not just its words, so posts carry the real insight.",
  },
  {
    icon: PenLine,
    title: "Platform-native writing",
    body: "LinkedIn posts with hooks that survive “see more”, readable spacing and a real CTA. X posts and threads that are tight, dense and conversational.",
  },
  {
    icon: Fingerprint,
    title: "Brand DNA",
    body: "A writing identity built from your own posts, so drafts use your rhythm, your vocabulary and your kind of hooks.",
  },
];

const SECONDARY: Feature[] = [
  { icon: AudioLines, title: "Six writing styles", body: "Professional, conversational, storytelling, educational, bold, founder-style." },
  { icon: Magnet, title: "Viral hook generator", body: "5–10 alternative openings for every post, in different patterns." },
  { icon: Gauge, title: "Content scoring", body: "Hook, readability, structure and fit scores with concrete fixes." },
  { icon: ImageIcon, title: "Quote cards & visuals", body: "On-brand visuals built from the post’s strongest line. AI imagery coming soon." },
  { icon: Library, title: "Content library", body: "Every source, transcript and draft saved, tagged and searchable." },
  { icon: BarChart3, title: "Performance analytics", body: "See which hooks, topics and formats your audience responds to." },
  { icon: CalendarDays, title: "Calendar & scheduling", body: "Plan your week today. Direct publishing to LinkedIn and X is on the way.", soon: true },
];

export function Features() {
  return (
    <Section id="features">
      <SectionHeading
        eyebrow="Features"
        title={
          <>
            Everything between <span className="italic text-primary">“great video”</span> and “posted”.
          </>
        }
      />

      <div className="mt-14 grid gap-4 lg:grid-cols-3">
        {PRIMARY.map((f, i) => {
          const Icon = f.icon;
          return (
            <Reveal key={f.title} delay={i * 90} className="rounded-[var(--radius-card)] border border-line bg-surface p-7 shadow-soft">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary text-[#dce6d8]">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-6 text-[19px] font-semibold tracking-[-0.01em] text-ink">{f.title}</h3>
              <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted">{f.body}</p>
            </Reveal>
          );
        })}
      </div>

      <Reveal delay={120} className="mt-4 overflow-hidden rounded-[var(--radius-card)] border border-line">
        {/* gap-px over a line-coloured background draws hairline dividers without extra cards */}
        <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {SECONDARY.map((f) => {
            const Icon = f.icon;
            return (
              <li key={f.title} className="bg-surface p-6">
                <div className="flex items-center gap-2">
                  <Icon className="size-[18px] text-sage" />
                  <h3 className="text-[14.5px] font-semibold text-ink">{f.title}</h3>
                  {f.soon ? (
                    <span className="rounded-full bg-cream px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-wide text-muted">
                      Soon
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{f.body}</p>
              </li>
            );
          })}
          <li className="flex flex-col justify-center bg-accent-soft p-6">
            <p className="text-[13.5px] font-medium text-primary-deep">And one source becomes:</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              LinkedIn post · X post · X thread · quote card · hooks
            </p>
          </li>
        </ul>
      </Reveal>
    </Section>
  );
}
