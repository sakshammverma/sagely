"use client";

import { useMemo, useState } from "react";
import { Wand2 } from "lucide-react";
import { Dialog, Segmented, Switch } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea, fieldClass } from "@/components/ui/primitives";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { FORMATS, HOOK_CATEGORIES, STYLES } from "@/lib/options";
import { classifyHook, engagementRate, formatER, inferFormat } from "@/lib/intelligence";
import { workspace } from "@/lib/store";
import type {
  ContentFormat,
  GenerationSettings,
  HookCategory,
  PostMetrics,
  TargetPlatform,
  WritingStyle,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export type LogPublishedInitial = {
  platform: TargetPlatform;
  content: string;
  hook?: string;
  creationId?: string | null;
  variantId?: string | null;
  style?: WritingStyle | "unknown";
  settings?: GenerationSettings | null;
  sourceUrl?: string | null;
  topic?: string;
  hasImage?: boolean;
};

type MetricKey = keyof PostMetrics;
const METRICS: { key: MetricKey; label: string }[] = [
  { key: "impressions", label: "Impressions" },
  { key: "likes", label: "Likes / reactions" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Reposts / shares" },
  { key: "clicks", label: "Link clicks" },
];

function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/**
 * Log a post the user published (manually, since direct publishing and
 * analytics import aren't available yet) and optionally its metrics.
 * Metrics left blank are stored as null, never as zero.
 */
export function LogPublishedDialog({
  open,
  onClose,
  initial,
  editId,
}: {
  open: boolean;
  onClose: () => void;
  initial?: LogPublishedInitial;
  editId?: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={editId ? "Edit published post" : "Log a published post"}
      description="Track what you posted and how it did. Metrics are optional — add them now or come back after a few days."
    >
      {open ? <LogForm key={editId ?? "new"} initial={initial} editId={editId} onDone={onClose} /> : null}
    </Dialog>
  );
}

function LogForm({ initial, editId, onDone }: { initial?: LogPublishedInitial; editId?: string; onDone: () => void }) {
  const toast = useToast();
  const existing = useMemo(() => (editId ? workspace.get().published.find((p) => p.id === editId) : undefined), [editId]);

  const [platform, setPlatform] = useState<TargetPlatform>(existing?.platform ?? initial?.platform ?? "linkedin");
  const [content, setContent] = useState(existing?.content ?? initial?.content ?? "");
  const [hookOverride, setHookOverride] = useState<string | null>(existing?.hook ?? initial?.hook ?? null);
  const [topic, setTopic] = useState(existing?.topic ?? initial?.topic ?? "");
  const [style, setStyle] = useState<WritingStyle | "unknown">(existing?.style ?? initial?.style ?? "unknown");
  const [hasImage, setHasImage] = useState(existing?.hasImage ?? initial?.hasImage ?? false);
  const [publishedAt, setPublishedAt] = useState(toLocalInput(existing?.publishedAt ?? new Date().toISOString()));
  const [hookCat, setHookCat] = useState<HookCategory | "auto">(existing?.hookCategory ?? "auto");
  const [format, setFormat] = useState<ContentFormat | "auto">(existing?.format ?? "auto");
  const [metrics, setMetrics] = useState<Record<MetricKey, string>>(() => {
    const m = existing?.metrics;
    const s = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
    return {
      impressions: s(m?.impressions),
      likes: s(m?.likes),
      comments: s(m?.comments),
      shares: s(m?.shares),
      clicks: s(m?.clicks),
    };
  });

  const hook = (hookOverride ?? content.trim().split("\n")[0] ?? "").trim();
  const autoHook = classifyHook(hook);
  const isThread = platform === "x" && (initial?.settings?.xFormat === "thread" || /\n\s*\n/.test(content) && content.length > 280);
  const autoFormat = inferFormat(platform, content, hasImage, isThread);
  const parsedMetrics: PostMetrics = {
    impressions: num(metrics.impressions),
    likes: num(metrics.likes),
    comments: num(metrics.comments),
    shares: num(metrics.shares),
    clicks: num(metrics.clicks),
  };
  const er = engagementRate(parsedMetrics);
  const anyMetric = Object.values(parsedMetrics).some((v) => v !== null);

  function save() {
    if (!content.trim()) return;
    const s = workspace.get();
    const profileId = s.activeProfileId ?? s.brandProfiles[0]?.id ?? null;
    const record = {
      platform,
      content: content.trim(),
      hook,
      topic: topic.trim(),
      format: format === "auto" ? autoFormat : format,
      hookCategory: hookCat === "auto" ? autoHook : hookCat,
      style,
      hasImage,
      publishedAt: new Date(publishedAt).toISOString(),
      metrics: parsedMetrics,
      metricsSource: "manual" as const,
      metricsUpdatedAt: anyMetric ? new Date().toISOString() : null,
    };
    if (existing) {
      workspace.updatePublished(existing.id, record);
      toast("Post updated");
    } else {
      workspace.addPublished({
        ...record,
        profileId,
        creationId: initial?.creationId ?? null,
        variantId: initial?.variantId ?? null,
        sourceUrl: initial?.sourceUrl ?? null,
        settings: initial?.settings ?? null,
      });
      toast(anyMetric ? "Post logged with metrics" : "Post logged — add metrics any time");
    }
    onDone();
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div>
          <Label>Platform</Label>
          <Segmented
            value={platform}
            onChange={setPlatform}
            ariaLabel="Platform"
            options={[
              { value: "linkedin", label: "LinkedIn", icon: <LinkedInIcon className="size-3.5 text-linkedin" /> },
              { value: "x", label: "X", icon: <XIcon className="size-3.5" /> },
            ]}
          />
        </div>
        <div>
          <Label htmlFor="pub-date">Published</Label>
          <Input id="pub-date" type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} required />
        </div>
      </div>

      <div>
        <Label htmlFor="pub-content">Post content</Label>
        <Textarea
          id="pub-content"
          rows={6}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste the post exactly as published…"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="pub-hook">Hook</Label>
          <Input
            id="pub-hook"
            value={hook}
            onChange={(e) => setHookOverride(e.target.value)}
            placeholder="First line of the post"
          />
        </div>
        <div>
          <Label htmlFor="pub-topic">Topic</Label>
          <Input
            id="pub-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. AI engineering"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          id="pub-hookcat"
          label="Hook type"
          value={hookCat}
          onChange={(v) => setHookCat(v as HookCategory | "auto")}
          options={[
            { value: "auto", label: `Auto · ${HOOK_CATEGORIES.find((h) => h.value === autoHook)?.label}` },
            ...HOOK_CATEGORIES.map((h) => ({ value: h.value, label: h.label })),
          ]}
        />
        <SelectField
          id="pub-format"
          label="Format"
          value={format}
          onChange={(v) => setFormat(v as ContentFormat | "auto")}
          options={[
            { value: "auto", label: `Auto · ${FORMATS.find((f) => f.value === autoFormat)?.label}` },
            ...FORMATS.map((f) => ({ value: f.value, label: f.label })),
          ]}
        />
        <SelectField
          id="pub-style"
          label="Writing style"
          value={style}
          onChange={(v) => setStyle(v as WritingStyle | "unknown")}
          options={[{ value: "unknown", label: "Not sure / written myself" }, ...STYLES.map((s) => ({ value: s.value, label: s.label }))]}
        />
      </div>

      <Switch checked={hasImage} onChange={setHasImage} label="Posted with an image or visual" />

      <fieldset className="rounded-2xl border border-line bg-canvas/60 p-4">
        <legend className="px-1 text-[13px] font-medium text-ink-soft">Metrics (optional)</legend>
        <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
          Copy these from the post’s analytics on {platform === "linkedin" ? "LinkedIn" : "X"}. Leave anything you don’t have blank — we
          never treat missing numbers as zero.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {METRICS.map((m) => (
            <div key={m.key}>
              <Label htmlFor={`m-${m.key}`} className="text-[12px]">
                {m.label}
              </Label>
              <Input
                id={`m-${m.key}`}
                inputMode="numeric"
                value={metrics[m.key]}
                onChange={(e) => setMetrics((s) => ({ ...s, [m.key]: e.target.value.replace(/[^\d]/g, "") }))}
                placeholder="—"
                className="tabular-nums"
              />
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted">
          <Wand2 className="size-3.5 text-sage" />
          {er !== null ? (
            <>
              Engagement rate: <span className="font-semibold tabular-nums text-primary">{formatER(er)}</span>
            </>
          ) : (
            "Add impressions to calculate engagement rate."
          )}
        </p>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!content.trim()}>
          {existing ? "Save changes" : "Log post"}
        </Button>
      </div>
    </form>
  );
}

function num(v: string): number | null {
  if (!v.trim()) return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(fieldClass, "h-10 appearance-none bg-[length:12px] pr-8")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
