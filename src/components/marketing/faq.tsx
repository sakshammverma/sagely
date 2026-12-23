import { AccordionItem, Reveal } from "@/components/ui/interactive";
import { BRAND } from "@/lib/brand";
import { ROOM_ENABLED } from "@/lib/flags";
import { Section, SectionHeading } from "./section";

const FAQS: { q: string; a: string }[] = [
  {
    q: "Which links are supported?",
    a: "YouTube videos, Shorts and Instagram Reels. TikTok isn’t supported yet. Public YouTube videos are transcribed for you. Instagram doesn’t share what’s said in a Reel, so for Reels, and for private videos, you paste the transcript or upload a file instead. We never pretend a video was processed when it wasn’t.",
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
    a: `The Free plan includes 10 repurposes a month. Pro and Creator add higher limits, Brand DNA, Performance Intelligence and more, and are free to turn on during early access. We don’t take payments yet. Collections, your public profile, weekly recaps${ROOM_ENABLED ? ", Explore and The Room" : " and Explore"} are free on every plan.`,
  },
  {
    q: "Where are the analytics numbers from?",
    a: "From you. You log impressions, likes, comments and more for posts you publish, and Sagely analyses them. We’ll add official LinkedIn and X analytics imports where their APIs allow. We never invent metrics, and insights only appear once there’s enough data, with sample size shown.",
  },
  {
    q: "What happens to my data?",
    a: "Without an account, your drafts, samples and metrics stay on your device. When you sign in, they’re also saved to your account so you can use them anywhere, and you can export or delete them in Settings. To write your posts we send the content to AI providers such as Google and Groq. We don’t train models on it ourselves, but some providers may use what they receive to improve their services, so don’t submit anything confidential. The Privacy Policy has the details.",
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
          description={
            <>
              Anything else?{" "}
              <a
                href={`mailto:${BRAND.supportEmail}`}
                className="font-medium text-ink underline decoration-line-strong underline-offset-4 transition hover:text-primary hover:decoration-primary"
              >
                Write to us
              </a>
              . We read every message.
            </>
          }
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
