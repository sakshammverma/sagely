"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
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
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"report" | "block" | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={`Safety options for ${name}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "grid size-9 place-items-center rounded-full transition",
          variant === "light" ? "bg-surface/85 text-ink shadow-soft backdrop-blur hover:bg-surface" : "text-muted hover:bg-cream hover:text-ink",
        )}
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-20 w-48 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-float">
          <MenuItem icon={<Flag className="size-4" />} onClick={() => { setOpen(false); setDialog("report"); }}>
            Report {targetType === "message" ? "message" : name}
          </MenuItem>
          <MenuItem danger icon={<Ban className="size-4" />} onClick={() => { setOpen(false); setDialog("block"); }}>
            Block {name}
          </MenuItem>
        </div>
      ) : null}
      <ReportDialogLocal
        open={dialog === "report"}
        onClose={() => setDialog(null)}
        userId={userId}
        name={name}
        targetType={targetType}
        targetId={targetId}
        onAlsoBlocked={onBlocked}
      />
      <BlockDialog open={dialog === "block"} onClose={() => setDialog(null)} userId={userId} name={name} onBlocked={onBlocked} />
    </div>
  );
}

function MenuItem({ icon, children, onClick, danger }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13.5px] hover:bg-cream", danger ? "text-danger" : "text-ink")}
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  );
}

async function block(userId: string) {
  return requestJson<{ blocked: boolean }>("POST", "/api/safety/block", { userId });
}

function BlockDialog({ open, onClose, userId, name, onBlocked }: { open: boolean; onClose: () => void; userId: string; name: string; onBlocked?: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Block ${name}?`}
      description="You won’t see each other anywhere — in The Room, on profiles, in Explore or in messages. Any match ends. They aren’t told."
    >
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const r = await block(userId);
            setBusy(false);
            if (r.ok) {
              toast(`${name} is blocked`);
              onClose();
              onBlocked?.();
            } else toast(r.error.message, "error");
          }}
        >
          Block
        </Button>
      </div>
    </Dialog>
  );
}

function ReportDialogLocal({
  open,
  onClose,
  userId,
  name,
  targetType,
  targetId,
  onAlsoBlocked,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  name: string;
  targetType: "room_profile" | "message";
  targetId?: string;
  onAlsoBlocked?: () => void;
}) {
  const toast = useToast();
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
    toast("Thanks — our moderators will review this.");
    setReason("");
    setDetails("");
    onClose();
    if (blocked) onAlsoBlocked?.();
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Report ${targetType === "message" ? "this message" : name}`} description="Reports are confidential. If someone is in danger, contact local emergency services.">
      <div className="space-y-2">
        {REASONS.map((r) => (
          <label key={r.value} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-[13.5px] hover:bg-cream has-[:checked]:border-primary has-[:checked]:bg-accent/50">
            <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="accent-[#355b45]" />
            {r.label}
          </label>
        ))}
      </div>
      <div className="mt-4 space-y-1.5">
        <Label htmlFor="rdetails">Details (optional)</Label>
        <Textarea id="rdetails" rows={3} maxLength={1000} className="py-2.5" value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
      <label className="mt-3 flex items-center gap-2 text-[13.5px] text-ink-soft">
        <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="accent-[#355b45]" />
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
    </Dialog>
  );
}
