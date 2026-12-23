"use client";

import { useState } from "react";
import { ArrowUpRight, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { postJson } from "@/lib/api";
import type { BrandContext } from "@/lib/brand-context";
import { HOOK_CATEGORIES, labelFor } from "@/lib/options";
import type { ApiErrorBody, HookCategory, PerformanceContext, TargetPlatform } from "@/lib/types";

/** What /api/hooks accepts. */
const MIN_POST = 20;
const MAX_POST = 8000;

type Hook = { text: string; category: HookCategory; why: string };

export function HooksPanel({
  post,
  subject,
  platform,
  target,
  fromVideo,
  brand,
  performance,
  allowed,
  aiConfigured,
  onUse,
  onUpgrade,
}: {
  post: string;
  /** The post without its opening. When this changes, earlier hooks may no longer fit. */
  subject: string;
  platform: TargetPlatform;
  /** Which draft a hook is applied to, e.g. "LinkedIn post B". */
  target: string;
  fromVideo: string[];
  brand: BrandContext | null;
  performance: PerformanceContext | null;
  allowed: boolean;
  aiConfigured: boolean | null;
  onUse: (hook: string) => void;
  onUpgrade: () => void;
}) {
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [writtenFor, setWrittenFor] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiErrorBody | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    const res = await postJson<{ hooks: Hook[] }>("/api/hooks", {
      post: post.slice(0, MAX_POST),
      platform,
      count: 8,
      brand,
      performance,
    });
    setLoading(false);
    if (res.ok) {
      setHooks(res.hooks);
      setWrittenFor(subject);
    } else setError(res.error);
  };

  const disabledReason =
    aiConfigured === false
      ? "AI generation isn’t available right now."
      : post.trim().length < MIN_POST
        ? "Write a little more of your post first."
        : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-soft @lg:flex-row @lg:items-center @lg:justify-between @lg:p-5">
        <div>
          <p className="text-[14px] font-semibold text-ink">Viral hook generator</p>
          <p className="mt-0.5 text-[12.5px] text-muted">
            8 alternative openings across curiosity, contrarian, personal, number and story patterns, for your {target}.
          </p>
          {allowed && disabledReason ? <p className="mt-1.5 text-[12.5px] text-warn">{disabledReason}</p> : null}
        </div>
        {allowed ? (
          <Button
            onClick={run}
            loading={loading}
            disabled={Boolean(disabledReason)}
            leading={!loading ? <Sparkles className="size-4" /> : null}
          >
            {hooks.length ? "New hooks" : "Generate hooks"}
          </Button>
        ) : (
          <Button variant="soft" onClick={onUpgrade} leading={<Lock className="size-3.5" />}>
            Unlock on Pro
          </Button>
        )}
      </div>

      {error ? <p role="alert" className="rounded-xl bg-danger-soft/60 px-3 py-2.5 text-[13px] text-danger">{error.message}</p> : null}

      <p role="status" className="sr-only">
        {loading ? "Writing hooks…" : hooks.length ? `${hooks.length} hooks ready` : ""}
      </p>

      {!loading && hooks.length && writtenFor !== subject ? (
        <p className="rounded-xl border border-warn/25 bg-warn-soft/50 px-3 py-2.5 text-[12.5px] leading-snug text-ink-soft">
          You’ve edited the post since these hooks were written. Choose “New hooks” to match it.
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-2.5 @lg:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-[92px] rounded-2xl" />
          ))}
        </div>
      ) : hooks.length ? (
        <div className="grid gap-2.5 @lg:grid-cols-2">
          {hooks.map((h, i) => (
            <HookCard key={i} text={h.text} meta={labelFor(HOOK_CATEGORIES, h.category)} why={h.why} onUse={() => onUse(h.text)} />
          ))}
        </div>
      ) : null}

      {fromVideo.length ? (
        <div>
          <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.12em] text-sage">From your video</p>
          <div className="grid gap-2.5 @lg:grid-cols-2">
            {fromVideo.map((h, i) => (
              <HookCard key={`${i}-${h}`} text={h} meta="From the source" onUse={() => onUse(h)} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HookCard({ text, meta, why, onUse }: { text: string; meta: string; why?: string; onUse: () => void }) {
  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 transition hover:border-line-strong hover:shadow-soft">
      <div>
        <Badge tone="sage" className="mb-2">
          {meta}
        </Badge>
        <p className="text-[14px] font-medium leading-snug text-ink">{text}</p>
        {why ? <p className="mt-1.5 text-[12px] leading-snug text-muted">{why}</p> : null}
      </div>
      <button
        type="button"
        onClick={onUse}
        aria-label={`Use this hook: ${text}`}
        className="-mb-2 mt-1 inline-flex min-h-8 items-center gap-1 self-start text-[12.5px] font-medium text-primary opacity-80 transition group-hover:opacity-100 hover:underline"
      >
        Use this hook <ArrowUpRight className="size-3.5" />
      </button>
    </div>
  );
}
