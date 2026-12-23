import type { PostMetrics } from "@/lib/types";

export type MetricKey = keyof PostMetrics;
export type MetricDraft = Record<MetricKey, string>;

const KEYS: MetricKey[] = ["impressions", "likes", "comments", "shares", "clicks"];
const MAX = 10_000_000_000;

export function metricDraft(m?: PostMetrics): MetricDraft {
  return Object.fromEntries(KEYS.map((k) => [k, m?.[k]?.toString() ?? ""])) as MetricDraft;
}

/** Blank means "not known" (null). Anything that isn’t a plain count is an error, never a guess. */
export function parseMetric(raw: string): { value: number | null; error?: string } {
  const v = raw.trim();
  if (!v) return { value: null };
  if (/^[-−]/.test(v)) return { value: null, error: "Can’t be negative" };
  // Analytics pages show 1,234 or 1 234; "1.2" and "1.2k" are ambiguous or rounded, so ask for the full number.
  if (!/^(\d+|\d{1,3}([,\s]\d{3})+)$/.test(v)) return { value: null, error: "Use a whole number, like 1200" };
  const value = Number(v.replace(/\D/g, ""));
  return value > MAX ? { value: null, error: "That number is too large" } : { value };
}

export function parseMetrics(draft: MetricDraft) {
  const metrics = {} as PostMetrics;
  const errors: Partial<Record<MetricKey, string>> = {};
  for (const k of KEYS) {
    const { value, error } = parseMetric(draft[k]);
    metrics[k] = value;
    if (error) errors[k] = error;
  }
  return { metrics, errors, firstError: KEYS.find((k) => errors[k]) };
}
