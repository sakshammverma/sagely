"use client";

import { useState } from "react";
import { ChevronDown, Lock, Pencil, Plus, Trash2, Users } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/interactive";
import { Menu, type MenuEntry } from "@/components/ui/menu";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { canUse, getPlan } from "@/lib/plans";
import { workspace, useWorkspace } from "@/lib/store";
import type { BrandProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProfileSwitcher({ active }: { active: BrandProfile }) {
  const ws = useWorkspace();
  const toast = useToast();
  const { open: openUpgrade } = useUpgrade();
  // `open` is separate so the wording stays put while a dialog closes.
  const [dialog, setDialog] = useState<{ open: boolean; mode: "create" | "rename"; id: string; name: string }>({
    open: false,
    mode: "create",
    id: "",
    name: "",
  });
  const [deleting, setDeleting] = useState<{ open: boolean; id: string; name: string }>({ open: false, id: "", name: "" });

  const multi = canUse(ws.plan, "multiProfile");
  const max = getPlan(ws.plan).brandProfiles;
  const atLimit = ws.brandProfiles.length >= max;

  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const closeDelete = () => setDeleting((d) => ({ ...d, open: false }));

  function submit() {
    if (!dialog.open) return;
    const name = dialog.name.trim().slice(0, 80);
    if (!name) return;
    if (dialog.mode === "create") {
      const id = workspace.createProfile(name);
      workspace.setActiveProfile(id);
      toast(`Created “${name}”`);
    } else {
      workspace.renameProfile(dialog.id, name);
      toast("Profile renamed");
    }
    closeDialog();
  }

  function addProfile() {
    if (!multi) {
      openUpgrade("Creator gives you up to 10 brand profiles, each with its own Brand DNA and performance data.");
    } else if (atLimit) {
      toast(`Your plan includes ${max} brand profiles`, "info");
    } else {
      setDialog({ open: true, mode: "create", id: "", name: "" });
    }
  }

  const items: MenuEntry[] = [
    { heading: "Brand profiles" },
    ...ws.brandProfiles.map((p) => ({
      key: p.id,
      label: p.name,
      description: `${p.dna ? `DNA v${p.dnaVersion}` : "No DNA yet"} · ${p.samples.length} sample${p.samples.length === 1 ? "" : "s"}`,
      icon: (
        <span className="grid size-6 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary" aria-hidden>
          {p.name.charAt(0).toUpperCase()}
        </span>
      ),
      checked: p.id === active.id,
      onSelect: () => workspace.setActiveProfile(p.id),
    })),
    { separator: true },
    {
      label: `Rename “${active.name}”`,
      key: "rename",
      icon: <Pencil />,
      onSelect: () => setDialog({ open: true, mode: "rename", id: active.id, name: active.name }),
    },
    {
      label: "Add client profile",
      key: "add",
      icon: multi ? <Plus /> : <Lock />,
      trailing: multi ? undefined : (
        <span className="rounded-full bg-accent px-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-primary">Creator</span>
      ),
      onSelect: addProfile,
    },
    ...(ws.brandProfiles.length > 1
      ? [
          {
            label: "Delete profile",
            key: "delete",
            icon: <Trash2 />,
            danger: true,
            onSelect: () => setDeleting({ open: true, id: active.id, name: active.name }),
          },
        ]
      : []),
  ];

  return (
    <>
      <Menu
        triggerClassName="flex h-11 items-center gap-2.5 rounded-2xl border border-line bg-surface pl-2 pr-3 shadow-soft transition hover:border-line-strong"
        panelClassName="w-[270px]"
        trigger={(open) => (
          <>
            <span className="sr-only">Brand profile: </span>
            <span className="grid size-7 place-items-center rounded-full bg-sage text-[12px] font-semibold text-surface" aria-hidden>
              {active.name.charAt(0).toUpperCase()}
            </span>
            <span className="max-w-[160px] truncate text-[13.5px] font-medium text-ink">{active.name}</span>
            <ChevronDown className={cn("size-4 text-muted transition", open && "rotate-180")} aria-hidden />
          </>
        )}
        items={items}
      />

      <Dialog
        open={dialog.open}
        onClose={closeDialog}
        title={dialog.mode === "create" ? "New brand profile" : "Rename profile"}
        description={
          dialog.mode === "create" ? (
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5" /> Each profile has its own samples, Brand DNA and rules.
            </span>
          ) : undefined
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Label htmlFor="profile-name">Name</Label>
          <Input
            id="profile-name"
            // The dialog focuses whatever carries this attribute when it opens; React's autoFocus only runs on mount.
            ref={(el) => el?.setAttribute("autofocus", "")}
            maxLength={80}
            value={dialog.name}
            onChange={(e) => setDialog((d) => ({ ...d, name: e.target.value }))}
            placeholder="e.g. Acme Co. — CEO"
          />
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={closeDialog}>
              Cancel
            </Button>
            <Button type="submit" disabled={!dialog.name.trim()}>
              {dialog.mode === "create" ? "Create profile" : "Save"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={deleting.open}
        title="Delete this profile?"
        description={`“${deleting.name}”, its samples and its Brand DNA will be deleted. This can’t be undone.`}
        confirmLabel="Delete profile"
        onConfirm={() => {
          closeDelete();
          workspace.removeProfile(deleting.id);
          toast("Profile deleted", "info");
        }}
        onClose={closeDelete}
      />
    </>
  );
}
