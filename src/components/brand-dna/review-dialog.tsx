"use client";

import { useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { Dialog } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { getPlan } from "@/lib/plans";
import { workspace, useWorkspace } from "@/lib/store";
import type { BrandSampleSource } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ReviewBatch = {
  source: BrandSampleSource;
  items: { text: string; sourceLabel: string }[];
  note?: string;
  errors?: string[];
};

export function ReviewDialog({
  batch,
  profileId,
  onClose,
}: {
  batch: ReviewBatch | null;
  profileId: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!batch}
      onClose={onClose}
      size="lg"
      title="Review your samples"
      description="Only keep writing that’s genuinely yours — your Brand DNA is built from exactly what you add here."
    >
      {batch && profileId ? (
        // Remount the body for every new batch so selection state resets.
        <ReviewBody key={batch.items.map((i) => i.text.length).join(":") + batch.items.length} batch={batch} profileId={profileId} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}

function ReviewBody({ batch, profileId, onClose }: { batch: ReviewBatch; profileId: string; onClose: () => void }) {
  const ws = useWorkspace();
  const toast = useToast();
  const { open } = useUpgrade();
  const [checked, setChecked] = useState<boolean[]>(() => batch.items.map(() => true));
  const [expanded, setExpanded] = useState<number | null>(null);

  const profile = ws.brandProfiles.find((p) => p.id === profileId);
  const limit = getPlan(ws.plan).samplesPerProfile;
  const remaining = Math.max(0, limit - (profile?.samples.length ?? 0));
  const selected = checked.filter(Boolean).length;
  const overLimit = selected > remaining;

  function add() {
    const picked = batch.items.filter((_, i) => checked[i]);
    const added = workspace.addSamples(
      profileId,
      picked.map((s) => ({ text: s.text, source: batch.source, sourceLabel: s.sourceLabel })),
    );
    const skipped = picked.length - added;
    if (added) toast(`Added ${added} sample${added === 1 ? "" : "s"} to your Brand DNA`);
    else toast("No new samples added — they were duplicates, too short, or over your limit", "info");
    onClose();
    if (skipped > 0 && overLimit) {
      open(`Your plan holds ${limit} samples per profile. Pro holds 100, so your voice gets sharper with every post.`);
    }
  }

  return (
    <div>
      {batch.errors?.length ? (
        <div className="mb-4 space-y-1.5 rounded-xl border border-danger/20 bg-danger-soft/60 p-3">
          {batch.errors.map((e) => (
            <p key={e} className="flex gap-2 text-[12.5px] text-danger">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {e}
            </p>
          ))}
        </div>
      ) : null}
      {batch.note ? <p className="mb-3 text-[12.5px] text-muted">{batch.note}</p> : null}

      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[13px] text-ink-soft">
          <span className="font-semibold text-ink">{selected}</span> of {batch.items.length} selected
        </p>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setChecked(batch.items.map(() => true))}>
            Select all
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setChecked(batch.items.map(() => false))}>
            Clear
          </Button>
        </div>
      </div>

      <ul className="thin-scroll max-h-[46vh] space-y-2 overflow-y-auto pr-1">
        {batch.items.map((item, i) => (
          <li
            key={i}
            className={cn(
              "rounded-xl border p-3 transition-colors",
              checked[i] ? "border-sage/50 bg-accent-soft/50" : "border-line bg-surface",
            )}
          >
            <div className="flex gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked[i]}
                aria-label={`Include sample ${i + 1}`}
                onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition",
                  checked[i] ? "border-primary bg-primary text-surface" : "border-line-strong bg-surface",
                )}
              >
                {checked[i] ? <Check className="size-3.5" /> : null}
              </button>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "whitespace-pre-line text-[13px] leading-relaxed text-ink-soft",
                    expanded !== i && "line-clamp-3",
                  )}
                >
                  {item.text}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone="outline" className="max-w-[60%] truncate">
                    {item.sourceLabel}
                  </Badge>
                  <span className="text-[11.5px] text-faint">{item.text.length.toLocaleString()} chars</span>
                  {item.text.length > 220 ? (
                    <button
                      type="button"
                      onClick={() => setExpanded(expanded === i ? null : i)}
                      className="ml-auto text-[12px] font-medium text-primary hover:underline"
                    >
                      {expanded === i ? "Show less" : "Show more"}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn("text-[12.5px]", overLimit ? "text-warn" : "text-muted")}>
          {overLimit
            ? `Your plan has room for ${remaining} more sample${remaining === 1 ? "" : "s"} in this profile.`
            : `${remaining} of ${limit} sample slots left in this profile.`}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={add} disabled={!selected || remaining === 0}>
            Add {Math.min(selected, remaining) || ""} sample{Math.min(selected, remaining) === 1 ? "" : "s"}
          </Button>
        </div>
      </div>
    </div>
  );
}
