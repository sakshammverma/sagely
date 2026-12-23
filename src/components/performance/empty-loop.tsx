import { BarChart3, Brain, Send, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

const STEPS = [
  { icon: Sparkles, title: "Generate", body: "Repurpose a video into posts in your voice." },
  { icon: Send, title: "Publish", body: "Post it on LinkedIn or X, then log it here." },
  { icon: BarChart3, title: "Track", body: "Add impressions, reactions and comments." },
  { icon: Brain, title: "Learn", body: "Sagely finds what works for your audience and uses it next time." },
];

export function EmptyLoop({ onLog, onExample }: { onLog: () => void; onExample: () => void }) {
  return (
    <Card className="paper overflow-hidden">
      <div className="px-6 pb-8 pt-9 text-center sm:px-10">
        <h2 id="loop-h" tabIndex={-1} className="mx-auto max-w-xl font-display text-[32px] leading-tight text-ink outline-none sm:text-[38px]">
          Every post you log makes the next one better.
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-[14.5px] leading-relaxed text-muted">
          Sagely learns which hooks, topics, formats and styles your audience responds to — from your own results, never from
          guesses — and feeds that back into generation.
        </p>

        <ol className="mx-auto mt-9 grid max-w-3xl gap-3 sm:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-2xl border border-line bg-surface p-4 text-left shadow-soft">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-accent-soft text-primary">
                  <s.icon className="size-4" />
                </span>
                <span className="text-[11px] font-medium tabular-nums text-faint">0{i + 1}</span>
              </div>
              <p className="mt-3 text-[14px] font-semibold text-ink">{s.title}</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">{s.body}</p>
              {i < STEPS.length - 1 ? (
                <span className="absolute -right-2.5 top-1/2 z-10 hidden -translate-y-1/2 text-sage sm:block" aria-hidden>
                  →
                </span>
              ) : null}
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Button size="lg" onClick={onLog}>
            Log your first post
          </Button>
          <Button size="lg" variant="secondary" onClick={onExample}>
            Preview with example data
          </Button>
        </div>
        <p className="mt-3 text-[12px] text-muted">Example data is fictional and never mixed with your posts.</p>
      </div>
    </Card>
  );
}
