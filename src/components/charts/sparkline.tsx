import { cn } from "@/lib/utils";

/** Minimal inline trend line. Nulls are skipped. */
export function Sparkline({
  values,
  className,
  stroke = "#355b45",
  fill = true,
}: {
  values: (number | null)[];
  className?: string;
  stroke?: string;
  fill?: boolean;
}) {
  const pts = values
    .map((v, i) => (v === null ? null : { i, v }))
    .filter((p): p is { i: number; v: number } => p !== null);
  if (pts.length < 2) return <div className={cn("h-8", className)} aria-hidden />;

  const W = 100;
  const H = 30;
  const max = Math.max(...pts.map((p) => p.v));
  const min = Math.min(...pts.map((p) => p.v));
  const span = max - min || 1;
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * W;
  const y = (v: number) => 3 + (1 - (v - min) / span) * (H - 6);
  const d = pts.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(2)},${y(p.v).toFixed(2)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn("h-8 w-full", className)} aria-hidden>
      {fill ? (
        <path d={`${d} L${x(pts[pts.length - 1].i)},${H} L${x(pts[0].i)},${H} Z`} fill={stroke} fillOpacity="0.1" />
      ) : null}
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
