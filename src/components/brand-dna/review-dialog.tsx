"use client";

import { useRef, useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { Dialog } from "@/components/ui/interactive";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { getPlan, PLANS } from "@/lib/plans";
import { workspace, useWorkspace } from "@/lib/store";
import type { BrandSampleSource } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ReviewBatch = {
  source: BrandSampleSource;
  items: { text: string; sourceLabel: string }[];
  note?: string;
  errors?: string[];
  /** Runs once samples were added, e.g. to clear the field they came from. Not called on cancel. */
  onAdded?: () => void;
};

export type QueuedBatch = { id: string; profileId: string; batch: ReviewBatch };

export function ReviewDialog({
  queued,
  onClose,
}: {
  queued: QueuedBatch | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!queued}
      onClose={onClose}
      size="lg"
      title="Review your samples"
      description="Only keep writing that’s genuinely yours — your Brand DNA is built from exactly what you add here."
    >
      {queued ? (
        // Remount the body for every new batch so selection state resets.
        <ReviewBody key={queued.id} batch={queued.batch} profileId={queued.profileId} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}

/** Whether three lines of about `chars / 3` characters can't show it all. */
const mayClip = (text: string, chars: number) => text.length > chars || text.split("\n").length > 3;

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
  const bigger = PLANS.find((p) => p.samplesPerProfile > limit);
  const upgradeReason = bigger
    ? `Your plan holds ${limit} samples per profile. ${bigger.name} holds ${bigger.samplesPerProfile}, so your voice gets sharper with every post.`
    : null;
  const done = useRef(false);

  function add() {
    if (done.current) return;
    done.current = true;
    const picked = batch.items.filter((_, i) => checked[i]);
    const unique = picked.filter((s, i) => picked.findIndex((o) => o.text.trim() === s.text.trim()) === i);
    const added = workspace.addSamples(
      profileId,
      unique.map((s) => ({ text: s.text, source: batch.source, sourceLabel: s.sourceLabel })),
    );
    const skipped = picked.length - added;
    const why = overLimit ? "over your limit, already added or too short" : "already added or too short";
    if (added) {
      toast(`Added ${added} sample${added === 1 ? "" : "s"} to your Brand DNA${skipped ? `. ${skipped} skipped (${why})` : ""}`);
      batch.onAdded?.();
    } else toast(`No new samples added: ${why}`, "info");
    onClose();
    if (skipped > 0 && overLimit && upgradeReason) open(upgradeReason);
  }

  return (
    <div>
      {batch.errors?.length ? (
        <div className="mb-4 space-y-1.5 rounded-xl border border-danger/20 bg-danger-soft/60 p-3">
          {batch.errors.map((e, i) => (
            <p key={i} className="flex gap-2 text-[12.5px] text-danger">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {e}
            </p>
          ))}
        </div>
      ) : null}
      {ws.brandProfiles.length > 1 && profile ? (
        <p className="mb-3 break-words text-[12.5px] text-muted">
          Adding to <span className="font-medium text-ink">{profile.name}</span>
        </p>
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

      <ul className="thin-scroll space-y-2 sm:max-h-[46vh] sm:overflow-y-auto sm:pr-1">
        {batch.items.map((item, i) => (
          <li
            key={i}
            className={cn(
              "rounded-xl border p-3 transition-colors",
              checked[i] ? "border-sage/50 bg-accent-soft/50" : "border-line bg-surface",
            )}
          >
            <div className="flex gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked[i]}
                aria-label={`Include sample ${i + 1}`}
                onClick={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
                className="-ml-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg"
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center rounded-md border transition",
                    checked[i] ? "border-primary bg-primary text-surface" : "border-line-strong bg-surface",
                  )}
                >
                  {checked[i] ? <Check className="size-3.5" /> : null}
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "whitespace-pre-line text-[13px] leading-relaxed text-ink-soft wrap-anywhere",
                    expanded !== i && "line-clamp-3",
                  )}
                >
                  {item.text}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone="outline" className="min-w-0 max-w-[60%]">
                    <span className="truncate">{item.sourceLabel}</span>
                  </Badge>
                  <span className="shrink-0 text-[11.5px] text-faint">{item.text.length.toLocaleString()} chars</span>
                  {mayClip(item.text, 110) ? (
                    <button
                      type="button"
                      aria-expanded={expanded === i}
                      onClick={() => setExpanded(expanded === i ? null : i)}
                      className={cn(
                        "-my-1.5 ml-auto shrink-0 py-1.5 text-[12px] font-medium text-primary hover:underline",
                        !mayClip(item.text, 220) && "sm:hidden",
                      )}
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

      <div className="mt-5 flex flex-col gap-3 border-t border-line bg-surface pt-4 max-sm:sticky max-sm:bottom-0 max-sm:-mx-6 max-sm:px-6 max-sm:pb-4 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn("text-[12.5px]", overLimit ? "text-warn" : "text-muted")}>
          {overLimit
            ? remaining === 0
              ? "This profile’s sample slots are all used. Remove a sample to make room."
              : `Your plan has room for ${remaining} more sample${remaining === 1 ? "" : "s"} in this profile, so only the first ${remaining === 1 ? "one" : remaining} you’ve selected will be added.`
            : `${remaining} of ${limit} sample slots left in this profile.`}
          {overLimit && upgradeReason && bigger ? (
            <>
              {" "}
              <button
                type="button"
                onClick={() => open(upgradeReason)}
                className="-my-1.5 py-1.5 font-medium text-primary hover:underline"
              >
                Get {bigger.samplesPerProfile} slots
              </button>
            </>
          ) : null}
        </p>
        <div className="flex shrink-0 justify-end gap-2">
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
