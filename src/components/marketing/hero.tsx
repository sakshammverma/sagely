import { Check, Sparkles } from "lucide-react";
import { SAMPLES } from "@/lib/sample-content";
import { SagelyMark } from "@/components/ui/platform-icons";
import { HeroInput } from "./hero-input";
import { LinkedInCard, SourceCard, XCard } from "./post-cards";
import { Container, ExampleTag } from "./section";
import { SectionLink } from "./section-link";

export function Hero() {
  const s = SAMPLES[0];
  const li = s.result.linkedin[0];
  const x = s.result.x[0];

  return (
    <section className="relative overflow-hidden pb-20 pt-10 sm:pb-28 sm:pt-16">
      <div className="paper pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" aria-hidden />
      <Container className="relative">
        <div className="mx-auto flex max-w-[880px] flex-col items-center text-center">
          <SectionLink
            section="brand-dna"
            className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-1 pr-3.5 text-[12.5px] font-medium text-ink-soft shadow-soft backdrop-blur transition hover:border-line-strong"
          >
            <span className="rounded-full bg-wine px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#fbfaf5]">
              New
            </span>
            Brand DNA: every post, written in your voice
          </SectionLink>

          <h1
            className="mt-7 animate-fade-up font-display text-[52px] leading-[0.98] tracking-[-0.025em] text-ink [animation-delay:80ms] sm:text-[76px] lg:text-[92px]"
          >
            One video.
            <br />
            <span className="italic text-wine">Endless</span> content possibilities.
          </h1>

          <p className="mt-6 max-w-[620px] animate-fade-up text-[17px] leading-relaxed text-muted [animation-delay:160ms] sm:text-[19px]">
            Paste an Instagram Reel or YouTube video. Sagely understands what was said and turns it into
            LinkedIn posts and X threads that sound like you, not like a robot.
          </p>

          <div className="mt-9 flex w-full animate-fade-up flex-col items-center [animation-delay:240ms]">
            <HeroInput />
            <SectionLink
              section="how"
              className="mt-1 py-1.5 text-[13.5px] font-medium text-ink-soft underline decoration-line-strong underline-offset-4 transition hover:text-primary hover:decoration-primary"
            >
              See how it works
            </SectionLink>
          </div>
        </div>

        {/* Product preview */}
        <div className="relative mx-auto mt-16 max-w-[1120px] animate-fade-up [animation-delay:380ms] sm:mt-20">
          <div className="relative rounded-[28px] border border-line bg-[#f8f5ee]/80 p-4 shadow-float sm:p-6 xl:p-10">
            <div className="absolute left-4 top-5 z-10 sm:left-6 sm:top-6">
              <ExampleTag>Sample · fictional creator</ExampleTag>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 pt-10 xl:grid-cols-[262px_auto_minmax(0,1fr)] xl:gap-8 xl:pt-4">
              {/* Source */}
              <div className="mx-auto w-full max-w-[340px] xl:animate-float">
                <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Your video</p>
                <SourceCard sample={s} />
                <div className="mt-3 rounded-xl border border-dashed border-line-strong bg-surface/60 px-3 py-2.5 text-[11.5px] italic leading-relaxed text-muted">
                  {s.transcriptExcerpt}
                </div>
              </div>

              {/* Engine */}
              <div className="flex flex-row items-center justify-center gap-3 xl:flex-col">
                <span className="hidden h-px w-10 bg-gradient-to-r from-transparent to-line-strong xl:block xl:h-16 xl:w-px xl:bg-gradient-to-b" aria-hidden />
                <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-line bg-surface px-4 py-4 shadow-soft">
                  <span className="relative grid size-11 place-items-center">
                    <span className="absolute inset-0 animate-breathe rounded-xl bg-accent" aria-hidden />
                    <SagelyMark className="relative size-8" />
                  </span>
                  <ul className="space-y-1.5 text-[11.5px] font-medium text-ink-soft">
                    {["Transcript read", "Insights found", "Your voice applied"].map((t) => (
                      <li key={t} className="flex items-center gap-1.5 whitespace-nowrap">
                        <Check className="size-3 text-primary" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="hidden h-px w-10 bg-gradient-to-r from-line-strong to-transparent xl:block xl:h-16 xl:w-px xl:bg-gradient-to-b" aria-hidden />
              </div>

              {/* Outputs */}
              <div className="relative">
                <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                  <Sparkles className="size-3 text-sage" /> Ready to publish
                </p>
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] sm:items-start">
                  <LinkedInCard
                    author="Maya Lin"
                    hook={li.hook}
                    body={li.body}
                    clamp
                    className="animate-fade-up [animation-delay:600ms]"
                  />
                  <XCard
                    author="Maya Lin"
                    handle="@mayabuilds"
                    posts={x.posts}
                    maxPosts={2}
                    className="animate-fade-up [animation-delay:760ms] sm:mt-10"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
