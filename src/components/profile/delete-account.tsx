"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { Card, CardHeader, Input, Label } from "@/components/ui/primitives";
import { requestJson } from "@/lib/api";
import { signOut } from "@/lib/auth-client";
import { forgetSync } from "@/lib/workspace-sync";

export function DeleteAccount({ username }: { username: string }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const res = await requestJson("DELETE", "/api/account", { confirm });
    if (!res.ok) {
      setBusy(false);
      setError(res.error.message);
      setOpen(true); // it may have been closed while the request ran
      return;
    }
    forgetSync();
    await signOut().catch(() => null);
    router.replace("/");
    router.refresh();
  }

  return (
    <Card className="border-danger/25">
      <CardHeader
        as="h2"
        title="Delete account"
        description="Permanently deletes your account, studio drafts, Brand DNA, profile, collections, saves, feed log, recaps, follows, messages, Room profile and uploaded photos. This can’t be undone."
      />
      <div className="px-5 pb-5 pt-4 sm:px-6">
        <p className="mb-3 text-[12.5px] text-muted">
          Want to keep your drafts? Export your workspace in{" "}
          <Link href="/app/settings" className="text-primary underline underline-offset-2">
            Settings
          </Link>{" "}
          first.
        </p>
        <Button variant="danger" onClick={() => {
            if (!busy) {
              setConfirm("");
              setError(null);
            }
            setOpen(true);
          }}>
          Delete my account…
        </Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your account?">
        <div className="space-y-4">
          <div className="flex gap-3 rounded-2xl bg-danger-soft p-3.5 text-[13.5px] text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>Everything tied to @{username} is erased immediately. Public links and share links stop working.</p>
          </div>
          <div>
            <Label htmlFor={id}>
              Type <strong className="font-semibold text-ink">{username}</strong> to confirm
            </Label>
            <Input id={id} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error ? (
            <p role="alert" className="text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={confirm.trim().replace(/^@/, "").toLowerCase() !== username.toLowerCase()} onClick={run}>
              Delete permanently
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
