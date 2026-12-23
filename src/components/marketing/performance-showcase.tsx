import { ArrowRight, LineChart } from "lucide-react";
import { Reveal } from "@/components/ui/interactive";
import { ExampleTag, Section, SectionHeading } from "./section";

const LOOP = ["Generate", "Publish", "Track", "Learn", "Generate better"];

const SERIES = [3.1, 3.4, 2.9, 3.8, 3.6, 4.2, 3.9, 4.6, 4.4, 5.1, 4.8, 5.6];

const HOOKS = [
  { label: "Personal experience", value: 6.2, n: 9 },
  { label: "Number / statistic", value: 5.4, n: 7 },
  { label: "Contrarian", value: 4.7, n: 5 },
  { label: "Question", value: 2.9, n: 6 },
];

const INSIGHTS = [
  {
    text: "Your personal storytelling posts get more comments than your educational ones.",
    meta: "n=14 · medium confidence",
  },
  {
    text: "Posts under 900 characters averaged a higher engagement rate than longer ones.",
    meta: "n=11 · low confidence",
  },
  {
    text: "Customer-conversation topics outperform general productivity content for your audience.",
    meta: "n=18 · medium confidence",
  },
];

function TrendLine() {
  const w = 520;
  const h = 150;
  const pad = 8;
  const min = Math.min(...SERIES) - 0.4;
  const max = Math.max(...SERIES) + 0.4;
  const pts = SERIES.map((v, i) => {
    const x = pad + (i / (SERIES.length - 1)) * (w - pad * 2);
    const y = pad + (1 - (v - min) / (max - min)) * (h - pad * 2);
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0]},${h} L${pts[0][0]},${h} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Example engagement rate trend, rising over twelve weeks">
      <defs>
        <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#78977b" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#78977b" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1={0} x2={w} y1={h * f} y2={h * f} stroke="#e5dfd1" strokeDasharray="3 5" />
      ))}
      <path d={area} fill="url(#trend-fill)" />
      <path d={line} fill="none" stroke="#355b45" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="5" fill="#fffefa" stroke="#355b45" strokeWidth="2.2" />
    </svg>
  );
}

export function PerformanceShowcase() {
  const maxHook = Math.max(...HOOKS.map((h) => h.value));
  return (
    <Section id="performance" className="bg-[#f0ebdf]/60">
      <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <SectionHeading
          eyebrow="Performance Intelligence"
          title={
            <>
              Learns what works <span className="italic text-wine">for your audience.</span>
            </>
          }
          description="Log how your posts perform and Sagely finds the hooks, topics, formats and styles your audience responds to, then uses them to shape your next drafts."
        />
        <Reveal delay={100} className="shrink-0">
          <ol className="flex flex-wrap items-center gap-1.5" aria-label="Feedback loop">
            {LOOP.map((step, i) => (
              <li key={step} className="flex items-center gap-1.5">
                <span
                  className={
                    i === LOOP.length - 1
                      ? "rounded-full bg-primary px-3 py-1.5 text-[12.5px] font-medium text-[#fbfaf5]"
                      : "rounded-full border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-soft"
                  }
                >
                  {step}
                </span>
                {i < LOOP.length - 1 ? <ArrowRight className="size-3.5 text-faint" aria-hidden /> : null}
              </li>
            ))}
          </ol>
        </Reveal>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Reveal className="relative rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-soft">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
                <LineChart className="size-3.5 text-sage" /> Avg. engagement rate · 12 weeks
              </p>
              <p className="mt-1.5 font-display text-[40px] leading-none text-ink">5.6%</p>
            </div>
            <ExampleTag />
          </div>
          <div className="mt-5">
            <TrendLine />
          </div>
        </Reveal>

        <Reveal delay={90} className="relative rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-soft">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[12px] font-medium text-muted">Hook intelligence · avg. engagement rate</p>
            <ExampleTag />
          </div>
          <ul className="mt-5 space-y-4">
            {HOOKS.map((h, i) => (
              <li key={h.label}>
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-ink">{h.label}</span>
                  <span className="tabular-nums text-muted">
                    {h.value.toFixed(1)}% <span className="text-faint">· n={h.n}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-cream">
                  <div
                    className={i === 0 ? "h-full rounded-full bg-primary" : "h-full rounded-full bg-sage-soft"}
                    style={{ width: `${(h.value / maxHook) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {INSIGHTS.map((ins, i) => (
          <Reveal key={ins.text} delay={i * 90} className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-soft">
            <ExampleTag />
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink">{ins.text}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium text-primary-deep">{ins.meta}</span>
              <span className="text-[11px] text-faint">Correlation, not causation</span>
            </div>
          </Reveal>
        ))}
      </div>

      <p className="mt-6 text-[12.5px] leading-relaxed text-muted">
        Insights only appear once there’s enough data, and every one shows its sample size. Metrics are entered by you
        today; official LinkedIn and X analytics imports will follow where their APIs allow it.
      </p>
    </Section>
  );
}
