import { AccordionItem, Reveal } from "@/components/ui/interactive";
import { Section, SectionHeading } from "./section";

const FAQS: { q: string; a: string }[] = [
  {
    q: "Which links are supported?",
    a: "YouTube videos, Shorts and Instagram Reels. TikTok isn’t supported yet. When an automatic transcript isn’t available for a video, for example if it’s private or captions are disabled, we say so clearly and you can paste the transcript or upload a caption file (.srt, .vtt, .txt) instead. We never pretend a video was processed when it wasn’t.",
  },
  {
    q: "Is the content AI-generated? Will it sound like me?",
    a: "Yes, drafts are written by AI from your source content. With Brand DNA, Sagely first learns your writing style from posts you provide, so drafts follow your tone, structure and vocabulary. It never copies your old posts. You can always edit, regenerate or switch back to a standard style.",
  },
  {
    q: "Can I publish directly to LinkedIn and X?",
    a: "Not yet. Today you copy, export or plan posts on your calendar. Direct publishing and scheduling through the official LinkedIn and X APIs is on our roadmap and will only use permissions you explicitly grant.",
  },
  {
    q: "How does pricing work?",
    a: "The Free plan includes 10 repurposes a month, forever. Pro and Creator add higher limits, Brand DNA, Performance Intelligence and more. Collections, your public profile, weekly recaps, Explore and The Room are free on every plan. Paid plans open with account sign-up; nothing is charged during early access.",
  },
  {
    q: "Where are the analytics numbers from?",
    a: "From you. You log impressions, likes, comments and more for posts you publish, and Sagely analyses them. We’ll add official LinkedIn and X analytics imports where their APIs allow. We never invent metrics, and insights only appear once there’s enough data, with sample size shown.",
  },
  {
    q: "What happens to my data?",
    a: "During early access, your drafts, samples and metrics are stored on your device. Content is sent to our AI provider only to generate your posts, and API keys stay on our servers, never in your browser. We don’t use your content to train models.",
  },
];

export function Faq() {
  return (
    <Section id="faq">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <SectionHeading
          eyebrow="FAQ"
          title={
            <>
              Questions, <span className="italic text-wine">answered.</span>
            </>
          }
          description="Anything else? We read every message."
        />
        <Reveal delay={100} className="border-t border-line">
          {FAQS.map((f) => (
            <AccordionItem key={f.q} question={f.q}>
              {f.a}
            </AccordionItem>
          ))}
        </Reveal>
      </div>
    </Section>
  );
}
