import { Reveal } from "@/components/ui/interactive";
import { Section, SectionHeading } from "./section";

const AUDIENCE = [
  { who: "Founders", use: "Turn podcast appearances and product demos into thought leadership." },
  { who: "Content creators", use: "Give every YouTube video a second life on LinkedIn and X." },
  { who: "Personal brands", use: "Stay consistent without writing from a blank page each day." },
  { who: "Marketing agencies", use: "Repurpose client videos in each client’s own voice." },
  { who: "Influencers", use: "Bring your Reels’ best ideas to a professional audience." },
  { who: "Startup teams", use: "Make webinars and launch videos work harder." },
  { who: "Social media managers", use: "Go from one recording to a week of planned posts." },
];

export function Audience() {
  return (
    <Section id="who">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <SectionHeading
          eyebrow="Who it’s for"
          title={
            <>
              For people with <span className="italic text-primary">more ideas</span> than hours.
            </>
          }
          description="If you already make video, you already have the raw material. Sagely does the translation."
        />
        <Reveal delay={100}>
          <ul className="divide-y divide-line border-y border-line">
            {AUDIENCE.map((a) => (
              <li
                key={a.who}
                className="group flex flex-col gap-1 py-4 transition-colors sm:flex-row sm:items-baseline sm:gap-6"
              >
                <span className="w-56 shrink-0 font-display text-[24px] leading-tight text-ink transition-colors group-hover:text-primary">
                  {a.who}
                </span>
                <span className="text-[14.5px] leading-relaxed text-muted">{a.use}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </Section>
  );
}
