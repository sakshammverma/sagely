"use client";

import { useId, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { Textarea } from "@/components/ui/primitives";
import { postJson } from "@/lib/api";
import { ROOM_ENABLED } from "@/lib/flags";
import { cn } from "@/lib/utils";

export type ReportTargetType = "profile" | "collection" | "bookmark" | "recap" | "room_profile" | "message";
export type ReportReason = "spam" | "harassment" | "inappropriate" | "impersonation" | "underage" | "other";

const MAX_DETAILS = 1000;

const REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "harassment", label: "Harassment or bullying", hint: "Threats, insults, unwanted contact" },
  { value: "inappropriate", label: "Inappropriate content", hint: "Sexual, violent or hateful content" },
  { value: "spam", label: "Spam or scam", hint: "Fake engagement, scams, misleading links" },
  { value: "impersonation", label: "Impersonation", hint: "Pretending to be someone else" },
  { value: "underage", label: "May be under 18", hint: ROOM_ENABLED ? "Especially important in The Room" : "They look or say they’re younger than 18" },
  { value: "other", label: "Something else", hint: "Tell us below" },
];

/**
 * Report a person or something they posted. Pass `targetUserId` (Room/messages)
 * or `targetUsername` (public profile pages). Reports are confidential.
 */
export function ReportDialog({
  targetUserId,
  targetUsername,
  targetType,
  targetId,
  open,
  onClose,
}: {
  targetUserId?: string;
  targetUsername?: string;
  targetType: ReportTargetType;
  targetId?: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const uid = useId();

  function close() {
    onClose();
    setError(null);
    // Closing before sending keeps the draft: Escape is easy to hit by accident.
    if (!done) return;
    setReason(null);
    setDetails("");
    setDone(false);
  }

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    const res = await postJson("/api/safety/report", {
      targetUserId,
      targetUsername,
      targetType,
      targetId: targetId ?? null,
      reason,
      details: details.trim() || null,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error.code === "unauthorized" ? "Sign in to send a report." : res.error.message);
      return;
    }
    setDone(true);
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={done ? "Thanks for telling us" : "Report"}
      description={
        done
          ? undefined
          : "Reports are confidential — the person won’t know who reported them. Our team reviews every report."
      }
    >
      {done ? (
        <div className="space-y-4">
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-accent/60 p-4 text-[14px] text-primary-deep">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
            <p>
              We’ve received your report and will review it. If you don’t want to see this person, you can also block
              them — they won’t be notified.
            </p>
          </div>
          <Button autoFocus className="w-full" onClick={close}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <fieldset className="space-y-1.5">
            <legend className="mb-2 text-[13px] font-medium text-ink-soft">What’s wrong?</legend>
            {REASONS.map((r) => (
              <label
                key={r.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 transition",
                  reason === r.value ? "border-primary bg-accent/40" : "border-line hover:border-line-strong",
                )}
              >
                <input
                  type="radio"
                  name={`${uid}-reason`}
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="mt-1 accent-[var(--color-primary)]"
                />
                <span>
                  <span className="block text-[13.5px] font-medium text-ink">{r.label}</span>
                  <span className="block text-[12px] text-muted">{r.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor={`${uid}-details`} className="mb-1.5 block text-[13px] font-medium text-ink-soft">
              Details <span className="font-normal text-faint">(optional)</span>
            </label>
            <Textarea
              id={`${uid}-details`}
              rows={3}
              maxLength={MAX_DETAILS}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Anything that helps us understand what happened"
            />
            {details.length > MAX_DETAILS - 200 ? (
              <p className="mt-1 text-right text-[12px] tabular-nums text-muted">
                {details.length} / {MAX_DETAILS} characters
              </p>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="danger" onClick={submit} disabled={!reason} loading={busy}>
              Send report
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
