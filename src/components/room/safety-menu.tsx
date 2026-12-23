"use client";

import { useId, useState } from "react";
import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/interactive";
import { Menu } from "@/components/ui/menu";
import { Label, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { requestJson } from "@/lib/api";
import { cn } from "@/lib/utils";

const REASONS = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "inappropriate", label: "Inappropriate or sexual content" },
  { value: "spam", label: "Spam or scam" },
  { value: "impersonation", label: "Fake profile or impersonation" },
  { value: "underage", label: "May be under 18" },
  { value: "other", label: "Something else" },
] as const;

/** Report + block actions for Room cards and chats (calls the shared /api/safety endpoints). */
export function SafetyMenu({
  userId,
  name,
  targetType,
  targetId,
  onBlocked,
  className,
  variant = "light",
}: {
  userId: string;
  name: string;
  targetType: "room_profile" | "message";
  targetId?: string;
  onBlocked?: () => void;
  className?: string;
  variant?: "light" | "plain";
}) {
  const [dialog, setDialog] = useState<"report" | "block" | null>(null);

  return (
    <div className={className}>
      <Menu
        label={`Safety options for ${name}`}
        trigger={<MoreHorizontal className="size-4" />}
        triggerClassName={cn(
          "grid size-9 place-items-center rounded-full transition",
          variant === "light" ? "bg-surface/85 text-ink shadow-soft backdrop-blur hover:bg-surface" : "text-muted hover:bg-cream hover:text-ink",
        )}
        items={[
          { key: "report", label: `Report ${targetType === "message" ? "message" : name}`, icon: <Flag />, onSelect: () => setDialog("report") },
          { key: "block", label: `Block ${name}`, icon: <Ban />, danger: true, onSelect: () => setDialog("block") },
        ]}
      />
      <Dialog
        open={dialog === "report"}
        onClose={() => setDialog(null)}
        title={`Report ${targetType === "message" ? "this message" : name}`}
        description="Reports are confidential. If someone is in danger, contact local emergency services."
      >
        {/* Mounted only while open, so a cancelled report never comes back half filled in. */}
        {dialog === "report" ? (
          <ReportForm onClose={() => setDialog(null)} userId={userId} name={name} targetType={targetType} targetId={targetId} onAlsoBlocked={onBlocked} />
        ) : null}
      </Dialog>
      <BlockDialog open={dialog === "block"} onClose={() => setDialog(null)} userId={userId} name={name} onBlocked={onBlocked} />
    </div>
  );
}

async function block(userId: string) {
  return requestJson<{ blocked: boolean }>("POST", "/api/safety/block", { userId });
}

function BlockDialog({ open, onClose, userId, name, onBlocked }: { open: boolean; onClose: () => void; userId: string; name: string; onBlocked?: () => void }) {
  const toast = useToast();
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={`Block ${name}?`}
      description="You won’t see each other anywhere — in The Room, on profiles, in Explore or in messages. Any match ends. They aren’t told."
      confirmLabel="Block"
      onConfirm={async () => {
        const r = await block(userId);
        if (!r.ok) return toast(r.error.message, "error");
        toast(`${name} is blocked`);
        onClose();
        onBlocked?.();
      }}
    />
  );
}

function ReportForm({
  onClose,
  userId,
  name,
  targetType,
  targetId,
  onAlsoBlocked,
}: {
  onClose: () => void;
  userId: string;
  name: string;
  targetType: "room_profile" | "message";
  targetId?: string;
  onAlsoBlocked?: () => void;
}) {
  const toast = useToast();
  const id = useId();
  const [reason, setReason] = useState<(typeof REASONS)[number]["value"] | "">("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!reason) return;
    setBusy(true);
    const r = await requestJson("POST", "/api/safety/report", {
      targetUserId: userId,
      targetType,
      targetId,
      reason,
      details: details.trim() || undefined,
    });
    let blocked = false;
    if (r.ok && alsoBlock) blocked = (await block(userId)).ok;
    setBusy(false);
    if (!r.ok) {
      toast(r.error.message, "error");
      return;
    }
    if (alsoBlock && !blocked) toast(`Report sent, but we couldn’t block ${name}. Please try blocking again.`, "error");
    else toast("Thanks — our moderators will review this.");
    onClose();
    if (blocked) onAlsoBlocked?.();
  }

  return (
    <>
      <fieldset className="space-y-2">
        <legend className="sr-only">Reason</legend>
        {REASONS.map((r) => (
          <label key={r.value} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[13.5px] hover:bg-cream has-[:checked]:border-primary has-[:checked]:bg-accent/50">
            <input type="radio" name={`${id}-reason`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 shrink-0 accent-[#355b45]" />
            {r.label}
          </label>
        ))}
      </fieldset>
      <div className="mt-4 space-y-1.5">
        <Label htmlFor={`${id}-details`}>Details (optional)</Label>
        <Textarea id={`${id}-details`} rows={3} maxLength={1000} className="py-2.5" value={details} onChange={(e) => setDetails(e.target.value)} />
        <p className="text-right text-[11.5px] text-faint">{details.length}/1000</p>
      </div>
      <label className="mt-1 flex cursor-pointer items-center gap-2 py-1.5 text-[13.5px] text-ink-soft">
        <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="size-4 shrink-0 accent-[#355b45]" />
        Also block {name}
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={busy} disabled={!reason} onClick={submit}>
          Send report
        </Button>
      </div>
    </>
  );
}
