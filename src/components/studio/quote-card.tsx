"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Download, ImagePlus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label, Textarea } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import type { VisualSuggestion } from "@/lib/types";
import { cn } from "@/lib/utils";

type Template = "forest" | "cream" | "sage";
type Ratio = "square" | "landscape";

const TEMPLATES: Record<Template, { bg: string; fg: string; accent: string; sub: string; label: string }> = {
  forest: { bg: "#2f5140", fg: "#f5f1e8", accent: "#a9bfa9", sub: "#cfdccc", label: "Forest" },
  cream: { bg: "#f5f1e8", fg: "#242a25", accent: "#355b45", sub: "#6d7069", label: "Cream" },
  sage: { bg: "#dce6d8", fg: "#22392b", accent: "#355b45", sub: "#4c5f50", label: "Sage" },
};

/**
 * Renders a real, downloadable quote card on <canvas> (no AI image model
 * involved). The headline comes from the AI's visual suggestion and is editable.
 */
export function QuoteCardStudio({
  suggestion,
  attached,
  onAttach,
  imageGenAvailable,
}: {
  suggestion: VisualSuggestion | null;
  attached: boolean;
  onAttach: (dataUrl: string | null) => void;
  imageGenAvailable: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fontProbe = useRef<HTMLSpanElement>(null);
  const [template, setTemplate] = useState<Template>("forest");
  const [ratio, setRatio] = useState<Ratio>("square");
  const [headline, setHeadline] = useState(suggestion?.headline ?? "");
  const [attribution, setAttribution] = useState(suggestion?.supportingText ?? "");

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      await document.fonts?.ready;
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const serif = fontProbe.current ? getComputedStyle(fontProbe.current).fontFamily : "Georgia, serif";
      renderCard(canvas, { template, ratio, headline, attribution, serif });
    };
    draw();
    return () => {
      cancelled = true;
    };
  }, [template, ratio, headline, attribution]);

  const dataUrl = () => canvasRef.current?.toDataURL("image/png") ?? null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <span ref={fontProbe} className="font-display pointer-events-none absolute opacity-0" aria-hidden>
        Aa
      </span>
      <div>
        <div className="overflow-hidden rounded-2xl border border-line bg-cream shadow-soft">
          <canvas ref={canvasRef} className="block h-auto w-full" aria-label="Quote card preview" />
        </div>
        {suggestion?.rationale ? (
          <p className="mt-3 flex gap-2 text-[12.5px] leading-snug text-muted">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-sage" />
            {suggestion.rationale}
          </p>
        ) : null}
      </div>

      <div className="space-y-4">
        <div>
          <Label>Headline</Label>
          <Textarea value={headline} onChange={(e) => setHeadline(e.target.value)} rows={3} className="text-[13.5px]" maxLength={140} />
        </div>
        <div>
          <Label>Attribution</Label>
          <Input value={attribution} onChange={(e) => setAttribution(e.target.value)} placeholder="Your name · @handle" />
        </div>
        <div>
          <Label>Style</Label>
          <div className="flex gap-2">
            {(Object.keys(TEMPLATES) as Template[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTemplate(t)}
                aria-pressed={template === t}
                title={TEMPLATES[t].label}
                className={cn(
                  "size-9 rounded-xl border-2 transition",
                  template === t ? "border-primary ring-2 ring-accent" : "border-line hover:border-line-strong",
                )}
                style={{ background: TEMPLATES[t].bg }}
              />
            ))}
          </div>
        </div>
        <div>
          <Label>Size</Label>
          <Segmented
            size="sm"
            value={ratio}
            onChange={setRatio}
            options={[
              { value: "square", label: "1:1 LinkedIn" },
              { value: "landscape", label: "16:9 X" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Button
            variant={attached ? "soft" : "primary"}
            leading={attached ? <Check className="size-4" /> : <ImagePlus className="size-4" />}
            onClick={() => onAttach(attached ? null : dataUrl())}
          >
            {attached ? "Attached to post" : "Use with post"}
          </Button>
          <Button
            variant="secondary"
            leading={<Download className="size-4" />}
            onClick={() => {
              const url = dataUrl();
              if (!url) return;
              const a = document.createElement("a");
              a.href = url;
              a.download = `sagely-quote-${ratio}.png`;
              a.click();
            }}
          >
            Download PNG
          </Button>
        </div>
        <div className="rounded-xl border border-dashed border-line-strong p-3 text-[12px] leading-snug text-muted">
          <p className="mb-1 flex items-center gap-1.5 font-medium text-ink-soft">
            AI image generation <Badge tone="neutral" className="px-1.5 py-0 text-[9.5px]">Soon</Badge>
          </p>
          {imageGenAvailable
            ? "Generate a conceptual visual from this post."
            : "Conceptual and infographic visuals are on the way. Quote cards are rendered locally and are ready now."}
        </div>
      </div>
    </div>
  );
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function renderCard(
  canvas: HTMLCanvasElement,
  o: { template: Template; ratio: Ratio; headline: string; attribution: string; serif: string },
) {
  const W = o.ratio === "square" ? 1080 : 1200;
  const H = o.ratio === "square" ? 1080 : 675;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const t = TEMPLATES[o.template];

  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle dot grain
  ctx.fillStyle = o.template === "forest" ? "rgba(255,255,255,0.035)" : "rgba(36,42,37,0.04)";
  for (let x = 12; x < W; x += 26) for (let y = 12; y < H; y += 26) ctx.fillRect(x, y, 2, 2);

  const pad = o.ratio === "square" ? 96 : 84;

  // Opening quote mark
  ctx.fillStyle = t.accent;
  ctx.font = `${o.ratio === "square" ? 220 : 170}px ${o.serif}`;
  ctx.textBaseline = "top";
  ctx.fillText("“", pad - 10, pad - 40);

  // Headline: shrink to fit
  const text = o.headline.trim() || "Your strongest line goes here.";
  const maxW = W - pad * 2;
  const maxH = H - pad * 2 - (o.ratio === "square" ? 260 : 190);
  let size = o.ratio === "square" ? 92 : 72;
  let lines: string[] = [];
  for (; size >= 36; size -= 4) {
    ctx.font = `${size}px ${o.serif}`;
    lines = wrap(ctx, text, maxW);
    if (lines.length * size * 1.12 <= maxH) break;
  }
  const lh = size * 1.12;
  const top = o.ratio === "square" ? pad + 190 : pad + 130;
  ctx.fillStyle = t.fg;
  lines.forEach((l, i) => ctx.fillText(l, pad, top + i * lh));

  // Divider + attribution
  const footY = H - pad - 10;
  ctx.fillStyle = t.accent;
  ctx.fillRect(pad, footY - 26, 56, 3);
  ctx.fillStyle = t.sub;
  ctx.font = `500 ${o.ratio === "square" ? 30 : 26}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(o.attribution.trim(), pad, footY + 20);
}
