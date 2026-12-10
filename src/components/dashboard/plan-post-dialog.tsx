"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Info } from "lucide-react";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useWorkspace, workspace } from "@/lib/store";
import type { TargetPlatform } from "@/lib/types";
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
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Plan a post"
      description="Pick a time slot. You’ll get the draft ready to copy when it’s time to post."
    >
      {open ? <PlanForm key={key} initial={initial} onDone={onClose} allowPick={allowPickFromLibrary} /> : null}
    </Dialog>
  );
}

function PlanForm({
  initial,
  onDone,
  allowPick,
}: {
  initial?: PlanPostInitial;
  onDone: () => void;
  allowPick: boolean;
}) {
  const ws = useWorkspace();
  const toast = useToast();
  const [platform, setPlatform] = useState<TargetPlatform>(initial?.platform ?? "linkedin");
  const [text, setText] = useState(initial?.text ?? "");
  const [creationId, setCreationId] = useState<string | null>(initial?.creationId ?? null);
  const [when, setWhen] = useState(toLocalInput(defaultSlot(initial?.date)));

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
            className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[14px] text-ink focus:border-sage focus:outline-none focus:ring-4 focus:ring-accent/70"
            defaultValue=""
            onChange={(e) => {
              const o = options.find((x) => x.value === e.target.value);
              if (o) {
                setText(o.text);
                setPlatform(o.platform);
                setCreationId(o.creationId);
              } else {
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

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Label>Platform</Label>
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
          <Label htmlFor="plan-when">Date & time</Label>
          <Input id="plan-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
        </div>
      </div>

      <div>
        <Label htmlFor="plan-text">Post</Label>
        <Textarea
          id="plan-text"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste or write the post you plan to publish…"
          required
        />
        {platform === "x" && text.length > 280 && !/\n\d+\/\d+\n/.test(text) ? (
          <p className="mt-1.5 text-[12px] text-warn">{text.length}/280 characters — trim it or post as a thread.</p>
        ) : null}
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-canvas px-3 py-2.5 text-[12.5px] leading-relaxed text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0 text-sage" />
        Direct publishing isn’t connected yet. This is a reminder: copy the post and publish it yourself.
      </p>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" leading={<CalendarPlus className="size-4" />} disabled={!text.trim()}>
          Add to calendar
        </Button>
      </div>
    </form>
  );
}
