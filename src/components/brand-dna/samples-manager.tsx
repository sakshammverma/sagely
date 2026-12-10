"use client";

import { useMemo, useState } from "react";
import { ChevronDown, FileText, Globe, ClipboardPaste, ThumbsUp, Trash2 } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Progress } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { LinkedInIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { getPlan } from "@/lib/plans";
import { workspace, useWorkspace } from "@/lib/store";
import type { BrandProfile, BrandSampleSource } from "@/lib/types";
import { cn, formatRelative, wordCount } from "@/lib/utils";

const SOURCE_META: Record<BrandSampleSource, { label: string; icon: React.ReactNode }> = {
  paste: { label: "Pasted", icon: <ClipboardPaste className="size-3" /> },
  upload: { label: "Upload", icon: <FileText className="size-3" /> },
  url: { label: "Website", icon: <Globe className="size-3" /> },
  linkedin: { label: "LinkedIn export", icon: <LinkedInIcon className="size-3" /> },
  approved: { label: "Approved draft", icon: <ThumbsUp className="size-3" /> },
};

type Filter = "all" | BrandSampleSource;

export function SamplesManager({ profile }: { profile: BrandProfile }) {
  const ws = useWorkspace();
  const toast = useToast();
  const { open } = useUpgrade();
  const plan = getPlan(ws.plan);
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const sources = useMemo(() => Array.from(new Set(profile.samples.map((s) => s.source))), [profile.samples]);
  const list = profile.samples.filter((s) => filter === "all" || s.source === filter);
  const visible = showAll ? list : list.slice(0, 6);
  const pct = (profile.samples.length / plan.samplesPerProfile) * 100;
  const totalWords = profile.samples.reduce((a, s) => a + wordCount(s.text), 0);

  return (
    <Card>
      <CardHeader
        title="Writing samples"
        description={`${profile.samples.length} sample${profile.samples.length === 1 ? "" : "s"} · ${totalWords.toLocaleString()} words. More variety gives a more accurate DNA.`}
      />
      <div className="px-5 pt-4 sm:px-6">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted">
            {profile.samples.length} / {plan.samplesPerProfile} on {plan.name}
          </span>
          {plan.id === "free" ? (
            <button type="button" onClick={() => open("Pro holds up to 100 writing samples per profile.")} className="font-medium text-primary hover:underline">
              Get 100 slots
            </button>
          ) : null}
        </div>
        <Progress value={pct} tone={pct >= 100 ? "warn" : "primary"} className="mt-2" />
      </div>

      {profile.samples.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-5" />}
          title="No samples yet"
          description="Add at least 3 posts you’ve written using one of the methods above. Posts that sound most like you work best."
        />
      ) : (
        <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
          {sources.length > 1 ? (
            <div className="scrollbar-none -mx-1 mb-3 overflow-x-auto px-1">
              <Segmented
                size="sm"
                value={filter}
                onChange={setFilter}
                ariaLabel="Filter samples by source"
                options={[
                  { value: "all" as Filter, label: "All" },
                  ...sources.map((s) => ({ value: s as Filter, label: SOURCE_META[s].label })),
                ]}
              />
            </div>
          ) : null}
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {visible.map((s) => {
              const open = expanded === s.id;
              return (
                <li key={s.id} className="group">
                  <div className="flex items-start gap-3 p-3.5">
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : s.id)}
                      className="min-w-0 flex-1 text-left"
                      aria-expanded={open}
                    >
                      <p className={cn("whitespace-pre-line text-[13px] leading-relaxed text-ink-soft", !open && "line-clamp-2")}>
                        {s.text}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge tone="neutral">
                          {SOURCE_META[s.source].icon}
                          {SOURCE_META[s.source].label}
                        </Badge>
                        {s.sourceLabel && s.sourceLabel !== SOURCE_META[s.source].label ? (
                          <span className="max-w-[220px] truncate text-[11.5px] text-faint">{s.sourceLabel}</span>
                        ) : null}
                        <span className="text-[11.5px] text-faint">· {formatRelative(s.addedAt)}</span>
                        <ChevronDown className={cn("ml-auto size-3.5 text-faint transition", open && "rotate-180")} />
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        workspace.removeSample(profile.id, s.id);
                        toast("Sample removed", "info");
                      }}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-faint opacity-100 transition hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                      aria-label="Remove sample"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.length > 6 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 text-[12.5px] font-medium text-primary hover:underline"
            >
              {showAll ? "Show fewer" : `Show all ${list.length}`}
            </button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
