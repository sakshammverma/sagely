"use client";

import { useState, type ReactNode } from "react";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { useToast } from "@/components/ui/toast";
import { requestJson } from "@/lib/api";
import { ROOM_ENABLED } from "@/lib/flags";

/**
 * Block / unblock with a confirmation step. Pass `userId` (Room/messages) or
 * `username` (public pages). Blocking is silent: the other person isn't told.
 */
export function BlockButton({
  userId,
  username,
  name,
  blocked: initialBlocked = false,
  onChange,
  variant = "danger",
  size = "md",
  className,
  children,
}: {
  userId?: string;
  username?: string;
  name?: string;
  blocked?: boolean;
  onChange?: (blocked: boolean) => void;
  variant?: "danger" | "secondary" | "ghost";
  size?: "sm" | "md";
  className?: string;
  children?: ReactNode;
}) {
  const toast = useToast();
  const [blocked, setBlocked] = useState(initialBlocked);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const who = name || (username ? `@${username}` : "this person");

  async function run(next: boolean) {
    setBusy(true);
    const res = await requestJson(next ? "POST" : "DELETE", "/api/safety/block", { userId, username });
    setBusy(false);
    if (!res.ok) {
      toast(res.error.code === "unauthorized" ? "Sign in to block accounts." : res.error.message, "error");
      return;
    }
    setConfirm(false);
    setBlocked(next);
    toast(next ? `Blocked ${who}` : `Unblocked ${who}`);
    onChange?.(next);
  }

  // One button for both states, so focus returns to it when the dialog closes.
  return (
    <>
      <Button
        variant={blocked ? "secondary" : variant}
        size={size}
        className={className}
        loading={blocked && busy}
        leading={blocked ? undefined : <Ban className="size-4" />}
        onClick={() => (blocked ? run(false) : setConfirm(true))}
      >
        {blocked ? (
          <>
            Unblock{name || username ? <span className="sr-only"> {who}</span> : null}
          </>
        ) : (
          (children ?? "Block")
        )}
      </Button>
      <BlockConfirmDialog open={confirm} who={who} busy={busy} onCancel={() => setConfirm(false)} onConfirm={() => run(true)} />
    </>
  );
}

export function BlockConfirmDialog({
  open,
  who,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  who: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={`Block ${who}?`}>
      <ul className="list-disc space-y-2 pl-4 text-[14px] leading-relaxed text-ink-soft">
        <li>You won’t see each other’s profiles, collections{ROOM_ENABLED ? ", recaps or Room cards" : " or recaps"}.</li>
        <li>Any follows between you are removed{ROOM_ENABLED ? ", and a Room match or chat ends" : ""}.</li>
        <li>They aren’t notified. You can unblock any time in Profile &amp; privacy.</li>
      </ul>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="danger" loading={busy} onClick={onConfirm}>
          Block
        </Button>
      </div>
    </Dialog>
  );
}
