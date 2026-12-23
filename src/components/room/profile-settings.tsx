"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/interactive";
import { Badge, Card, CardHeader, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { requestJson } from "@/lib/api";
import { ProfileForm } from "./profile-form";
import type { RoomStateResult } from "./room-shell";

export function ProfileSettings({ state, reload }: { state: RoomStateResult; reload: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const p = state.profile!;
  const [busy, setBusy] = useState<"active" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const confirmId = useId();

  function closeDelete() {
    setConfirmDelete(false);
    setTyped("");
  }

  async function toggleActive() {
    setBusy("active");
    const r = await requestJson("PATCH", "/api/room/profile", { active: !p.active });
    setBusy(null);
    if (!r.ok) return toast(r.error.message, "error");
    toast(p.active ? "Room profile paused" : "Welcome back — you’re visible again");
    reload();
  }

  async function del() {
    setBusy("delete");
    const r = await requestJson("DELETE", "/api/room/profile");
    setBusy(null);
    if (!r.ok) return toast(r.error.message, "error");
    toast("Your Room data has been deleted");
    closeDelete();
    router.push("/app/room");
    reload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="p-6 sm:p-7">
        <h2 className="mb-5 font-display text-[26px] leading-tight">Edit your Room profile</h2>
        <ProfileForm state={state} onSaved={reload} />
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Verification" />
          <div className="space-y-2 px-5 pb-5 pt-3 text-[13.5px] text-ink-soft sm:px-6">
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" /> Age verified · shown as {p.age}
            </p>
            {p.verificationMethod === "dev_attestation" ? <Badge tone="warn">Development self-attestation</Badge> : null}
          </div>
        </Card>
        <Card>
          <CardHeader
            title={p.active ? "Visible in The Room" : "Paused"}
            description={p.active ? "Pause to hide from discovery. Matches and chats keep working." : "Nobody can discover you while paused."}
          />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <Button variant="secondary" loading={busy === "active"} onClick={toggleActive} leading={p.active ? <Pause className="size-4" /> : <Play className="size-4" />}>
              {p.active ? "Pause my profile" : "Resume my profile"}
            </Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Delete Room data" description="Removes your Room profile, photo, likes, matches and all conversations. Your public profile and collections are not affected." />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <Button variant="danger" onClick={() => setConfirmDelete(true)} leading={<Trash2 className="size-4" />}>
              Delete my Room data
            </Button>
          </div>
        </Card>
      </div>

      <Dialog
        open={confirmDelete}
        onClose={closeDelete}
        title="Delete all Room data?"
        description="This permanently deletes your Room profile, photos, likes, matches and every message in your Room conversations — for both sides. It can’t be undone."
      >
        <label htmlFor={confirmId} className="mb-2 block text-[13px] text-muted">
          Type <strong className="text-ink">DELETE</strong> to confirm.
        </label>
        <Input id={confirmId} autoCapitalize="characters" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={closeDelete}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy === "delete"} disabled={typed.trim() !== "DELETE"} onClick={del}>
            Delete everything
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
