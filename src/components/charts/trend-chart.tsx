"use client";

import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type TrendDatum = { label: string; value: number | null; sub?: string };

const W = 600;
const H = 200;
const PAD_TOP = 14;
const PAD_BOTTOM = 6;

/**
 * Responsive area/line chart with hover tooltip. Hand-rolled SVG so it
 * inherits the design system instead of a chart library's look.
 * Null values render as gaps in the line (weeks without posts).
 */
export function TrendChart({
  data,
  format = (v) => String(v),
  height = 200,
  className,
  ariaLabel,
}: {
  data: TrendDatum[];
  format?: (v: number) => string;
  height?: number;
  className?: string;
  ariaLabel?: string;
}) {
  const gid = useId().replace(/:/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const { points, max, segments } = useMemo(() => {
    const vals = data.map((d) => d.value).filter((v): v is number => v !== null);
    const max = Math.max(1, ...vals) * 1.12;
    const step = data.length > 1 ? W / (data.length - 1) : 0;
    const points = data.map((d, i) => ({
      x: data.length > 1 ? i * step : W / 2,
      y: d.value === null ? null : PAD_TOP + (1 - d.value / max) * (H - PAD_TOP - PAD_BOTTOM),
    }));
    // Split into continuous segments (gaps on null)
    const segments: { x: number; y: number }[][] = [];
    let cur: { x: number; y: number }[] = [];
    for (const p of points) {
      if (p.y === null) {
        if (cur.length) segments.push(cur);
        cur = [];
      } else cur.push({ x: p.x, y: p.y });
    }
    if (cur.length) segments.push(cur);
    return { points, max, segments };
  }, [data]);

  const line = (seg: { x: number; y: number }[]) => {
    if (seg.length === 1) return `M${seg[0].x - 4},${seg[0].y} L${seg[0].x + 4},${seg[0].y}`;
    // Smooth with monotone-ish cubic curves
    let d = `M${seg[0].x},${seg[0].y}`;
    for (let i = 1; i < seg.length; i++) {
      const p0 = seg[i - 1];
      const p1 = seg[i];
      const cx = (p0.x + p1.x) / 2;
      d += ` C${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`;
    }
    return d;
  };

  const onMove = (clientX: number) => {
    const el = ref.current;
    if (!el || !data.length) return;
    const r = el.getBoundingClientRect();
    const rel = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHover(Math.round(rel * (data.length - 1)));
  };

  if (!data.length) {
    return (
      <div className={cn("grid place-items-center rounded-2xl border border-dashed border-line text-[13px] text-muted", className)} style={{ height }}>
        No data yet
      </div>
    );
  }

  const hp = hover !== null ? points[hover] : null;
  const hd = hover !== null ? data[hover] : null;
  const gridLines = [0.25, 0.5, 0.75];

  return (
    <div className={cn("relative select-none", className)}>
      <div
        ref={ref}
        className="relative"
        style={{ height }}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label={ariaLabel}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={`fill-${gid}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#355b45" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#355b45" stopOpacity="0" />
            </linearGradient>
          </defs>
          {gridLines.map((g) => (
            <line
              key={g}
              x1="0"
              x2={W}
              y1={PAD_TOP + g * (H - PAD_TOP - PAD_BOTTOM)}
              y2={PAD_TOP + g * (H - PAD_TOP - PAD_BOTTOM)}
              stroke="#e5dfd1"
              strokeDasharray="3 5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line x1="0" x2={W} y1={H - PAD_BOTTOM} y2={H - PAD_BOTTOM} stroke="#d6cfbe" vectorEffect="non-scaling-stroke" />
          {segments.map((seg, i) =>
            seg.length > 1 ? (
              <path
                key={`a${i}`}
                d={`${line(seg)} L${seg[seg.length - 1].x},${H - PAD_BOTTOM} L${seg[0].x},${H - PAD_BOTTOM} Z`}
                fill={`url(#fill-${gid})`}
              />
            ) : null,
          )}
          {segments.map((seg, i) => (
            <path
              key={`l${i}`}
              d={line(seg)}
              fill="none"
              stroke="#355b45"
              strokeWidth="2"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {hp ? (
            <line x1={hp.x} x2={hp.x} y1={PAD_TOP / 2} y2={H - PAD_BOTTOM} stroke="#78977b" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>

        {hp && hp.y !== null ? (
          <span
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary shadow-[0_0_0_4px_rgb(53_91_69/0.15)]"
            style={{ left: `${(hp.x / W) * 100}%`, top: `${(hp.y / H) * 100}%` }}
          />
        ) : null}

        {hp && hd ? (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-[calc(100%+6px)] whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[12px] text-[#f5f1e8] shadow-lift"
            style={{ left: `clamp(60px, ${(hp.x / W) * 100}%, calc(100% - 60px))` }}
          >
            <div className="text-[11px] text-[#c9c6b9]">{hd.label}</div>
            <div className="font-semibold tabular-nums">{hd.value === null ? "No posts" : format(hd.value)}</div>
            {hd.sub ? <div className="text-[11px] text-[#c9c6b9]">{hd.sub}</div> : null}
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex justify-between text-[11px] tabular-nums text-faint">
        <span>{data[0].label}</span>
        {data.length > 2 ? <span className="max-sm:hidden">{data[Math.floor(data.length / 2)].label}</span> : null}
        <span>{data[data.length - 1].label}</span>
      </div>
      <span className="sr-only">Maximum {format(max / 1.12)}</span>
    </div>
  );
}
