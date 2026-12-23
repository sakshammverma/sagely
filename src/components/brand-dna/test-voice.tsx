"use client";

import { useState } from "react";
import { Copy, FlaskConical, Fingerprint, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Input, Skeleton } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { buildBrandContext } from "@/lib/brand-context";
import { useWorkspace } from "@/lib/store";
import type { BrandProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ClientApiError, testMyVoice } from "./api";

/** The server rejects anything shorter. */
const MIN_TOPIC = 3;

const IDEAS = [
  "Why most meetings should be documents",
  "What I learned from my first failed launch",
  "The hiring mistake I keep seeing founders make",
];

export function TestVoice({ profile }: { profile: BrandProfile }) {
  const ws = useWorkspace();
  const toast = useToast();
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState<"linkedin" | "x">("linkedin");
  const [state, setState] = useState<
    { status: "idle" } | { status: "loading" } | { status: "done"; platform: "linkedin" | "x"; generic: string; personalized: string } | { status: "error"; message: string }
  >({ status: "idle" });

  async function run(t = topic) {
    const brand = buildBrandContext(profile, ws.feedback);
    if (!brand || t.trim().length < MIN_TOPIC || state.status === "loading") return;
    setTopic(t);
    setState({ status: "loading" });
    try {
      const res = await testMyVoice({ topic: t.trim(), platform, brand });
      setState({ status: "done", platform, generic: res.generic, personalized: res.personalized });
    } catch (err) {
      setState({ status: "error", message: err instanceof ClientApiError ? err.message : "Something went wrong." });
    }
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied to clipboard");
    } catch {
      toast("Couldn’t access the clipboard", "error");
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line bg-[linear-gradient(180deg,var(--color-accent-soft),transparent)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-surface">
              <FlaskConical className="size-[18px]" />
            </div>
            <div>
              <h2 className="font-display text-[26px] leading-none text-ink">Test my voice</h2>
              <p className="mt-1.5 text-[13px] text-muted">Give any topic. See a standard AI draft next to one written with your Brand DNA.</p>
            </div>
          </div>
          <Segmented
            size="sm"
            value={platform}
            onChange={setPlatform}
            ariaLabel="Platform"
            options={[
              { value: "linkedin", label: "LinkedIn", icon: <LinkedInIcon className="size-3.5 text-linkedin" /> },
              { value: "x", label: "X", icon: <XIcon className="size-3" /> },
            ]}
          />
        </div>
        <form
          className="mt-5 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={500}
            placeholder="e.g. Why I stopped doing weekly status meetings"
            className="h-11 flex-1"
            aria-label="Topic"
          />
          <Button type="submit" size="lg" className="h-11" loading={state.status === "loading"} disabled={topic.trim().length < MIN_TOPIC} leading={<Wand2 className="size-4" />}>
            Write both
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {IDEAS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => run(i)}
              disabled={state.status === "loading"}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-[12px] text-ink-soft transition hover:border-sage hover:text-ink disabled:opacity-50"
            >
              {i}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        {state.status === "loading" ? "Writing both drafts…" : state.status === "done" ? "Both drafts are ready." : ""}
      </p>
      <div className="grid md:grid-cols-2">
        <OutputPane
          label="Standard AI"
          icon={<Sparkles className="size-3.5" />}
          tone="neutral"
          state={state}
          text={state.status === "done" ? state.generic : null}
          onCopy={copy}
        />
        <OutputPane
          label="Your Brand DNA"
          icon={<Fingerprint className="size-3.5" />}
          tone="green"
          highlight
          state={state}
          text={state.status === "done" ? state.personalized : null}
          onCopy={copy}
        />
      </div>

      {state.status === "error" ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-danger-soft/50 px-5 py-3 sm:px-6">
          <p className="min-w-0 text-[12.5px] text-danger">{state.message}</p>
          <Button size="sm" variant="secondary" onClick={() => run()} disabled={topic.trim().length < MIN_TOPIC} leading={<RefreshCw className="size-3.5" />}>
            Retry
          </Button>
        </div>
      ) : null}
      {state.status === "done" ? (
        <p className="border-t border-line px-6 py-3 text-[11.5px] text-muted">
          Written for {state.platform === "x" ? "X" : "LinkedIn"}. Placeholders like [your example] mark spots where a real story of yours belongs. We never invent personal facts.
        </p>
      ) : null}
    </Card>
  );
}

function OutputPane({
  label,
  icon,
  tone,
  highlight,
  state,
  text,
  onCopy,
}: {
  label: string;
  icon: React.ReactNode;
  tone: "neutral" | "green";
  highlight?: boolean;
  state: { status: string };
  text: string | null;
  onCopy: (t: string) => void;
}) {
  return (
    <div className={cn("flex min-h-[260px] flex-col p-5 sm:p-6", highlight ? "bg-accent-soft/40 md:border-l md:border-line" : "max-md:border-b max-md:border-line")}>
      <div className="mb-3 flex items-center justify-between">
        <Badge tone={tone} className="gap-1.5">
          {icon}
          {label}
        </Badge>
        {text ? (
          <button type="button" onClick={() => onCopy(text)} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink" aria-label={`Copy ${label} draft`}>
            <Copy className="size-3.5" />
          </button>
        ) : null}
      </div>
      {state.status === "loading" ? (
        <div className="space-y-2.5">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-9/12" />
          <Skeleton className="h-4 w-10/12" />
          <Skeleton className="mt-4 h-4 w-8/12" />
          <Skeleton className="h-4 w-11/12" />
        </div>
      ) : text ? (
        <p className="animate-fade-in whitespace-pre-line wrap-anywhere text-[13.5px] leading-[1.65] text-ink">{text}</p>
      ) : (
        <div className="grid flex-1 place-items-center rounded-2xl border border-dashed border-line text-center">
          <p className="px-6 text-[12.5px] text-faint">Your {label === "Standard AI" ? "baseline" : "personalised"} draft appears here</p>
        </div>
      )}
    </div>
  );
}
