"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Wand2 } from "lucide-react";
import { Dialog, Segmented, Switch } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input, Label, Textarea, fieldClass } from "@/components/ui/primitives";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { metricDraft, parseMetrics, type MetricDraft, type MetricKey } from "@/components/performance/metric-input";
import { FORMATS, HOOK_CATEGORIES, STYLES } from "@/lib/options";
import { classifyHook, engagementRate, formatER, inferFormat } from "@/lib/intelligence";
import { workspace } from "@/lib/store";
import type {
  ContentFormat,
  GenerationSettings,
  HookCategory,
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

const METRICS: { key: MetricKey; label: string }[] = [
  { key: "impressions", label: "Impressions" },
  { key: "likes", label: "Likes / reactions" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Reposts / shares" },
  { key: "clicks", label: "Link clicks" },
];

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function publishedDateError(value: string): string | undefined {
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return "Enter the date and time you published it.";
  if (new Date(t).getFullYear() < 2000) return "Check the year. That’s before LinkedIn and X existed.";
  if (t > Date.now() + 60_000) return "This is in the future. Enter when it went live.";
}

const firstLine = (text: string) => text.trim().split("\n")[0] ?? "";

/** null when the hook is just the post’s first line, so it keeps following the content. */
function customHook(hook: string | undefined, content: string) {
  const h = hook?.trim();
  return h && h !== firstLine(content).trim() ? h : null;
}

function looksLikeThread(platform: TargetPlatform, content: string, settings?: GenerationSettings | null) {
  return platform === "x" && (settings?.xFormat === "thread" || (/\n\s*\n/.test(content) && content.length > 280));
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
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  function requestClose() {
    if (!dirty) return onClose();
    // Escape (or Android’s back gesture) can close the native dialog before we’re asked.
    const el = body.current?.closest("dialog");
    if (el && !el.open) el.showModal();
    setConfirming(true);
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={requestClose}
        size="lg"
        title={editId ? "Edit published post" : "Log a published post"}
        description="Track what you posted and how it did. Metrics are optional — add them now or come back after a few days."
      >
        {open ? (
          <div ref={body}>
            <LogForm
              key={editId ?? "new"}
              initial={initial}
              editId={editId}
              onDone={onClose}
              onCancel={requestClose}
              onDirtyChange={setDirty}
            />
          </div>
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={open && confirming}
        title={editId ? "Discard your changes?" : "Discard this post?"}
        description="What you’ve entered hasn’t been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setConfirming(false);
          onClose();
        }}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}

function LogForm({
  initial,
  editId,
  onDone,
  onCancel,
  onDirtyChange,
}: {
  initial?: LogPublishedInitial;
  editId?: string;
  onDone: () => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const toast = useToast();
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const existing = useMemo(() => (editId ? workspace.get().published.find((p) => p.id === editId) : undefined), [editId]);

  const [platform, setPlatform] = useState<TargetPlatform>(existing?.platform ?? initial?.platform ?? "linkedin");
  const [content, setContent] = useState(existing?.content ?? initial?.content ?? "");
  const [hookOverride, setHookOverride] = useState<string | null>(() =>
    existing ? customHook(existing.hook, existing.content) : customHook(initial?.hook, initial?.content ?? ""),
  );
  const [topic, setTopic] = useState(existing?.topic ?? initial?.topic ?? "");
  const [style, setStyle] = useState<WritingStyle | "unknown">(existing?.style ?? initial?.style ?? "unknown");
  const [hasImage, setHasImage] = useState(existing?.hasImage ?? initial?.hasImage ?? false);
  const [publishedAt, setPublishedAt] = useState(() => toLocalInput(existing?.publishedAt ?? new Date().toISOString()));
  // Only the resolved value is stored, so a value that matches what we’d detect reopens as "Auto".
  const [hookCat, setHookCat] = useState<HookCategory | "auto">(() =>
    existing && existing.hookCategory !== classifyHook(existing.hook) ? existing.hookCategory : "auto",
  );
  const [format, setFormat] = useState<ContentFormat | "auto">(() => {
    if (!existing) return "auto";
    const { platform: p, content: c, hasImage: img, settings } = existing;
    return existing.format === inferFormat(p, c, img, looksLikeThread(p, c, settings)) ? "auto" : existing.format;
  });
  const [metrics, setMetrics] = useState<MetricDraft>(() => metricDraft(existing?.metrics));
  const [submitted, setSubmitted] = useState(false);

  const snapshot = JSON.stringify([platform, content, hookOverride, topic, style, hasImage, publishedAt, hookCat, format, metrics]);
  const [original] = useState(snapshot);
  const dirty = snapshot !== original;
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const hook = hookOverride?.trim() || firstLine(content).trim();
  const autoHook = classifyHook(hook);
  const autoFormat = inferFormat(
    platform,
    content,
    hasImage,
    looksLikeThread(platform, content, existing ? existing.settings : initial?.settings),
  );
  const { metrics: parsedMetrics, errors: metricErrors, firstError: badMetric } = parseMetrics(metrics);
  const contentError = submitted && !content.trim() ? "Paste the post you published." : undefined;
  const dateError = submitted ? publishedDateError(publishedAt) : undefined;
  const er = engagementRate(parsedMetrics);
  const interactions =
    (parsedMetrics.likes ?? 0) + (parsedMetrics.comments ?? 0) + (parsedMetrics.shares ?? 0) + (parsedMetrics.clicks ?? 0);
  const anyMetric = Object.values(parsedMetrics).some((v) => v !== null);

  function save() {
    setSubmitted(true);
    const invalid = publishedDateError(publishedAt) ? "date" : !content.trim() ? "content" : badMetric;
    if (invalid) {
      form.current?.querySelector<HTMLElement>(`[id="${uid}-${invalid}"]`)?.focus();
      return;
    }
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
      ref={form}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Platform</span>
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
          <Label htmlFor={`${uid}-date`}>Published</Label>
          <Input
            id={`${uid}-date`}
            type="datetime-local"
            value={publishedAt}
            onChange={(e) => setPublishedAt(e.target.value)}
            required
            aria-invalid={dateError ? true : undefined}
            aria-describedby={dateError ? `${uid}-date-error` : undefined}
          />
          <FieldError id={`${uid}-date-error`} message={dateError} />
        </div>
      </div>

      <div>
        <Label htmlFor={`${uid}-content`}>Post content</Label>
        <Textarea
          id={`${uid}-content`}
          rows={6}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste the post exactly as published…"
          required
          aria-invalid={contentError ? true : undefined}
          aria-describedby={contentError ? `${uid}-content-error` : undefined}
        />
        <FieldError id={`${uid}-content-error`} message={contentError} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${uid}-hook`}>Hook</Label>
          <Input
            id={`${uid}-hook`}
            value={hookOverride ?? firstLine(content)}
            onChange={(e) => setHookOverride(e.target.value)}
            placeholder="First line of the post"
          />
        </div>
        <div>
          <Label htmlFor={`${uid}-topic`}>Topic</Label>
          <Input
            id={`${uid}-topic`}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. AI engineering"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          id={`${uid}-hookcat`}
          label="Hook type"
          value={hookCat}
          onChange={(v) => setHookCat(v as HookCategory | "auto")}
          options={[
            { value: "auto", label: `Auto · ${HOOK_CATEGORIES.find((h) => h.value === autoHook)?.label}` },
            ...HOOK_CATEGORIES.map((h) => ({ value: h.value, label: h.label })),
          ]}
        />
        <SelectField
          id={`${uid}-format`}
          label="Format"
          value={format}
          onChange={(v) => setFormat(v as ContentFormat | "auto")}
          options={[
            { value: "auto", label: `Auto · ${FORMATS.find((f) => f.value === autoFormat)?.label}` },
            ...FORMATS.map((f) => ({ value: f.value, label: f.label })),
          ]}
        />
        <SelectField
          id={`${uid}-style`}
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
              <Label htmlFor={`${uid}-${m.key}`} className="text-[12px]">
                {m.label}
              </Label>
              <Input
                id={`${uid}-${m.key}`}
                inputMode="numeric"
                value={metrics[m.key]}
                onChange={(e) => setMetrics((s) => ({ ...s, [m.key]: e.target.value }))}
                placeholder="—"
                className="tabular-nums"
                aria-invalid={metricErrors[m.key] ? true : undefined}
                aria-describedby={metricErrors[m.key] ? `${uid}-${m.key}-error` : undefined}
              />
              <FieldError id={`${uid}-${m.key}-error`} message={metricErrors[m.key]} />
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
        {er !== null && interactions > (parsedMetrics.impressions ?? 0) ? (
          <p className="mt-1.5 text-[12.5px] text-warn">These add up to more than your impressions. Double-check the numbers.</p>
        ) : null}
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          {existing ? "Save changes" : "Log post"}
        </Button>
      </div>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <div role="alert">
      {message ? (
        <p id={id} className="mt-1 text-[12px] leading-snug text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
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
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={cn(fieldClass, "h-10 pr-2")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
