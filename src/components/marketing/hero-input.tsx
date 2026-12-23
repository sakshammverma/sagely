"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowRight, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceIcon } from "@/components/ui/platform-icons";
import { describeSource, detectSource } from "@/lib/platforms";
import { cn } from "@/lib/utils";

export function HeroInput() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  // Tied to the navigation itself: this page is kept alive, so a plain flag would still be set after going back.
  const [submitting, startTransition] = useTransition();
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const detected = useMemo(() => detectSource(url), [url]);

  const hint = (() => {
    if (!url.trim()) return null;
    if (!detected)
      return invalid
        ? { tone: "error" as const, text: "That isn’t a link. Paste a full one, e.g. youtube.com/watch?v=…" }
        : { tone: "muted" as const, text: "Paste a full link, e.g. youtube.com/watch?v=…" };
    if (detected.supported) return { tone: "ok" as const, text: `${describeSource(detected)} detected` };
    if (detected.platform === "tiktok")
      return { tone: "warn" as const, text: "TikTok isn’t supported yet. You can paste its transcript in the studio." };
    if (detected.platform === "youtube" || detected.platform === "instagram")
      return { tone: "warn" as const, text: `That looks like a ${detected.platform === "youtube" ? "YouTube" : "Instagram"} page, not a single video. Try the video or Reel link.` };
    return { tone: "warn" as const, text: "We support YouTube and Instagram Reel links. Other sources: paste the text in the studio." };
  })();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const value = url.trim();
    if (value && !detected) {
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    startTransition(() => router.push(value ? `/app/create?url=${encodeURIComponent(value)}` : "/app/create"));
  }

  return (
    <form onSubmit={submit} className="w-full max-w-[640px]">
      <div
        className={cn(
          "group flex flex-col gap-2 rounded-[22px] border border-line-strong/70 bg-surface p-2 shadow-lift transition-[box-shadow,border-color] duration-300 sm:flex-row sm:items-center",
          "focus-within:border-sage focus-within:shadow-[0_0_0_5px_rgb(220_230_216/0.7),0_18px_40px_-18px_rgb(36_42_37/0.22)]",
        )}
      >
        <label htmlFor="hero-url" className="flex min-w-0 flex-1 items-center gap-2.5 px-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream transition-colors">
            {detected && detected.platform !== "unknown" ? (
              <SourceIcon platform={detected.platform} className="size-4" />
            ) : (
              <Link2 className="size-4 text-muted" />
            )}
          </span>
          <span className="sr-only">Video URL</span>
          <input
            ref={inputRef}
            id="hero-url"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setInvalid(false);
            }}
            aria-invalid={invalid || undefined}
            aria-describedby="hero-url-hint"
            placeholder="Paste a YouTube or Reel link"
            className="h-11 w-full min-w-0 text-ellipsis bg-transparent text-[15px] text-ink placeholder:text-faint focus:outline-none"
          />
        </label>
        <Button type="submit" size="lg" loading={submitting} trailing={!submitting ? <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" /> : null}>
          Repurpose my content
        </Button>
      </div>
      <p
        id="hero-url-hint"
        className={cn(
          "mt-3 min-h-5 pl-2 text-[12.5px] transition-colors",
          !hint && "text-muted",
          hint?.tone === "ok" && "text-primary",
          hint?.tone === "warn" && "text-warn",
          hint?.tone === "error" && "text-danger",
          hint?.tone === "muted" && "text-muted",
        )}
        aria-live="polite"
      >
        {hint ? hint.text : "Free to start · No credit card · Works with YouTube videos, Shorts and Instagram Reels"}
      </p>
    </form>
  );
}
