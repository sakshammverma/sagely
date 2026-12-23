"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Info } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { Input, Label, Textarea, fieldClass } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useWorkspace, workspace } from "@/lib/store";
import type { TargetPlatform } from "@/lib/types";
import { cn } from "@/lib/utils";
import { linkedinText, toLocalInput, xText } from "./helpers";

export type PlanPostInitial = {
  text?: string;
  platform?: TargetPlatform;
  creationId?: string | null;
  date?: Date;
};

function defaultSlot(base?: Date) {
  const d = base ? new Date(base) : new Date();
  if (!base) d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  // Planning for today after 9: suggest the next full hour, not one that has passed.
  const now = new Date();
  if (d < now && d.toDateString() === now.toDateString()) {
    const next = now.getHours() + 1;
    d.setHours(Math.min(next, 23), next > 23 ? 59 : 0);
  }
  return d;
}

/**
 * Plans a post on the calendar. Planned posts are reminders only — nothing
 * is published automatically until direct publishing is integrated.
 */
export function PlanPostDialog({
  open,
  onClose,
  initial,
  allowPickFromLibrary = false,
}: {
  open: boolean;
  onClose: () => void;
  initial?: PlanPostInitial;
  allowPickFromLibrary?: boolean;
}) {
  // Remount the form whenever the dialog opens with new initial values.
  const key = open ? `${initial?.creationId ?? ""}-${initial?.date?.toISOString() ?? ""}-${initial?.text?.slice(0, 20) ?? ""}` : "closed";
  const [dirty, setDirty] = useState(false);
  // While asking, the form’s dialog is closed but stays mounted, so “Keep editing” brings everything back.
  const [phase, setPhase] = useState<"edit" | "ask" | "resume">("edit");
  const done = () => {
    setDirty(false);
    setPhase("edit");
    onClose();
  };
  const requestClose = () => (dirty ? setPhase("ask") : done());
  return (
    <>
      <Dialog
        open={open && phase === "edit"}
        onClose={requestClose}
        title="Plan a post"
        description="Pick a time slot. You’ll get the draft ready to copy when it’s time to post."
      >
        {open ? (
          <PlanForm
            key={key}
            initial={initial}
            onDirty={setDirty}
            onCancel={requestClose}
            onDone={done}
            allowPick={allowPickFromLibrary}
          />
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={open && phase === "ask"}
        title="Discard this post?"
        description="It hasn’t been added to your calendar, so your changes to the text will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={done}
        onClose={() => {
          // Reopen a frame later, once focus is back on the page, so the form can return it there too.
          setPhase("resume");
          requestAnimationFrame(() => setPhase("edit"));
        }}
      />
    </>
  );
}

function PlanForm({
  initial,
  onDirty,
  onCancel,
  onDone,
  allowPick,
}: {
  initial?: PlanPostInitial;
  /** Called when the text starts or stops holding edits that closing would lose. */
  onDirty: (dirty: boolean) => void;
  onCancel: () => void;
  onDone: () => void;
  allowPick: boolean;
}) {
  const ws = useWorkspace();
  const toast = useToast();
  const [platform, setPlatform] = useState<TargetPlatform>(initial?.platform ?? "linkedin");
  const [text, setText] = useState(initial?.text ?? "");
  const [creationId, setCreationId] = useState<string | null>(initial?.creationId ?? null);
  const [when, setWhen] = useState(() => toLocalInput(defaultSlot(initial?.date)));
  const [picked, setPicked] = useState("");
  /** What the user wrote themselves, kept while they look at saved drafts. */
  const [own, setOwn] = useState(initial?.text ?? "");

  const options = useMemo(() => {
    const out: { value: string; label: string; text: string; platform: TargetPlatform; creationId: string }[] = [];
    for (const c of ws.creations.slice(0, 30)) {
      c.result.linkedin.forEach((v, i) =>
        out.push({
          value: `${c.id}:li:${i}`,
          label: `${c.title.slice(0, 48)} — LinkedIn ${i + 1}`,
          text: linkedinText(v),
          platform: "linkedin",
          creationId: c.id,
        }),
      );
      c.result.x.forEach((v, i) =>
        out.push({
          value: `${c.id}:x:${i}`,
          label: `${c.title.slice(0, 48)} — X ${i + 1}`,
          text: xText(v),
          platform: "x",
          creationId: c.id,
        }),
      );
    }
    return out;
  }, [ws.creations]);

  const isThread = platform === "x" && /^1\/\d+\n/.test(text.trimStart());
  const passed = new Date(when) < new Date();
  const limit = platform === "x" ? 280 : 3000;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const date = new Date(when);
    if (!text.trim() || Number.isNaN(date.getTime())) return;
    workspace.planPost({ platform, text: text.trim(), creationId, date: date.toISOString() });
    toast(`Planned for ${date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {allowPick && options.length > 0 ? (
        <div>
          <Label htmlFor="plan-pick">Start from a saved draft</Label>
          <select
            id="plan-pick"
            className={cn(fieldClass, "h-10")}
            value={picked}
            onChange={(e) => {
              const o = options.find((x) => x.value === e.target.value);
              setPicked(o?.value ?? "");
              if (!picked) setOwn(text);
              onDirty(o ? !!(picked ? own : text).trim() : !!own.trim());
              if (o) {
                setText(o.text);
                setPlatform(o.platform);
                setCreationId(o.creationId);
              } else {
                setText(own);
                setCreationId(null);
              }
            }}
          >
            <option value="">Write it myself</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">Platform</span>
          <Segmented
            value={platform}
            onChange={setPlatform}
            ariaLabel="Platform"
            options={[
              { value: "linkedin", label: "LinkedIn", icon: <LinkedInIcon className="size-3.5" /> },
              { value: "x", label: "X", icon: <XIcon className="size-3.5" /> },
            ]}
          />
        </div>
        <div className="min-w-[210px] flex-1 sm:flex-none">
          <Label htmlFor="plan-when">Date and time</Label>
          <Input id="plan-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required aria-describedby="plan-when-note" />
          <p id="plan-when-note" role="status" className={passed ? "mt-1.5 text-[12px] text-warn" : undefined}>
            {passed ? "This time has already passed." : null}
          </p>
        </div>
      </div>

      <div>
        <Label htmlFor="plan-text">Post</Label>
        <Textarea
          id="plan-text"
          rows={7}
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            const saved = picked ? options.find((o) => o.value === picked)?.text : initial?.text;
            setText(next);
            onDirty(!!next.trim() && next !== saved);
          }}
          aria-describedby="plan-text-note"
          placeholder="Paste or write the post you plan to publish…"
          required
        />
        <p
          id="plan-text-note"
          className={cn("mt-1.5 text-[12px] tabular-nums", text.length > limit && !isThread ? "text-warn" : "text-muted")}
        >
          {isThread
            ? "Numbered as a thread. Post each part separately."
            : `${text.length.toLocaleString()}/${limit.toLocaleString()} characters`}
          {text.length > limit && !isThread
            ? platform === "x"
              ? " — trim it or post as a thread."
              : " — LinkedIn won’t accept a post this long."
            : null}
        </p>
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-canvas px-3 py-2.5 text-[12.5px] leading-relaxed text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0 text-sage" />
        Direct publishing isn’t connected yet. This is a reminder: copy the post and publish it yourself.
      </p>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" leading={<CalendarPlus className="size-4" />} disabled={!text.trim()}>
          Add to calendar
        </Button>
      </div>
    </form>
  );
}
