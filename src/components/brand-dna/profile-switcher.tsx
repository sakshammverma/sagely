"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Lock, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Dialog } from "@/components/ui/interactive";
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
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<{ mode: "create" | "rename"; name: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const multi = canUse(ws.plan, "multiProfile");
  const max = getPlan(ws.plan).brandProfiles;
  const atLimit = ws.brandProfiles.length >= max;

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  function submit() {
    if (!dialog) return;
    const name = dialog.name.trim().slice(0, 80);
    if (!name) return;
    if (dialog.mode === "create") {
      const id = workspace.createProfile(name);
      workspace.setActiveProfile(id);
      toast(`Created “${name}”`);
    } else {
      workspace.renameProfile(active.id, name);
      toast("Profile renamed");
    }
    setDialog(null);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setMenu((m) => !m)}
        aria-haspopup="menu"
        aria-expanded={menu}
        className="flex h-11 items-center gap-2.5 rounded-2xl border border-line bg-surface pl-2 pr-3 shadow-soft transition hover:border-line-strong"
      >
        <span className="grid size-7 place-items-center rounded-full bg-sage text-[12px] font-semibold text-surface">
          {active.name.charAt(0).toUpperCase()}
        </span>
        <span className="max-w-[160px] truncate text-[13.5px] font-medium text-ink">{active.name}</span>
        <ChevronDown className={cn("size-4 text-muted transition", menu && "rotate-180")} />
      </button>

      {menu ? (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-[270px] animate-fade-in rounded-2xl border border-line bg-surface p-1.5 shadow-float"
        >
          <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Brand profiles</p>
          {ws.brandProfiles.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === active.id}
              onClick={() => {
                workspace.setActiveProfile(p.id);
                setMenu(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-cream"
            >
              <span className="grid size-6 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary">
                {p.name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{p.name}</span>
                <span className="block text-[11px] text-muted">
                  {p.dna ? `DNA v${p.dnaVersion}` : "No DNA yet"} · {p.samples.length} samples
                </span>
              </span>
              {p.id === active.id ? <Check className="size-4 text-primary" /> : null}
            </button>
          ))}
          <div className="my-1.5 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false);
              setDialog({ mode: "rename", name: active.name });
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-ink-soft hover:bg-cream"
          >
            <Pencil className="size-3.5" /> Rename “{active.name}”
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false);
              if (!multi) {
                openUpgrade("Creator gives you up to 10 brand profiles, each with its own Brand DNA and performance data.");
                return;
              }
              if (atLimit) {
                toast(`Your plan includes ${max} brand profiles`, "info");
                return;
              }
              setDialog({ mode: "create", name: "" });
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-ink-soft hover:bg-cream"
          >
            {multi ? <Plus className="size-3.5" /> : <Lock className="size-3.5" />}
            Add client profile
            {!multi ? (
              <span className="ml-auto rounded-full bg-accent px-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-primary">
                Creator
              </span>
            ) : null}
          </button>
          {ws.brandProfiles.length > 1 ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                if (window.confirm(`Delete “${active.name}” and its samples and Brand DNA? This can’t be undone.`)) {
                  workspace.removeProfile(active.id);
                  toast("Profile deleted", "info");
                }
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-danger hover:bg-danger-soft"
            >
              <Trash2 className="size-3.5" /> Delete profile
            </button>
          ) : null}
        </div>
      ) : null}

      <Dialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "create" ? "New brand profile" : "Rename profile"}
        description={
          dialog?.mode === "create" ? (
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
            autoFocus
            value={dialog?.name ?? ""}
            onChange={(e) => setDialog((d) => (d ? { ...d, name: e.target.value } : d))}
            placeholder="e.g. Acme Co. — CEO"
          />
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!dialog?.name.trim()}>
              {dialog?.mode === "create" ? "Create profile" : "Save"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
