"use client";

import { useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, FileUp, Globe, Info, ShieldCheck, UploadCloud } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, Input, Textarea } from "@/components/ui/primitives";
import { Disclosure } from "@/components/ui/interactive";
import { LinkedInIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useCapabilities } from "@/lib/use-capabilities";
import type { BrandProfile } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";
import { ClientApiError, importFromFile, importFromUrl, splitPasted } from "./api";
import type { ReviewBatch } from "./review-dialog";

const ACCEPT = ".txt,.md,.csv,.pdf,.docx,text/plain,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function SampleSources({
  profile,
  onReview,
  compact,
}: {
  profile: BrandProfile;
  onReview: (b: ReviewBatch) => void;
  compact?: boolean;
}) {
  return (
    <div className={cn("grid gap-4", compact ? "lg:grid-cols-3" : "lg:grid-cols-3")}>
      <LinkedInCard profile={profile} onReview={onReview} />
      <UploadCard onReview={onReview} />
      <UrlCard onReview={onReview} />
    </div>
  );
}

function MethodHeader({ n, icon, title, description }: { n: number; icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-primary">{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Method {n}</p>
        <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p>
      </div>
    </div>
  );
}

/* ── Shared: run file imports and hand off for review ─────── */

function useFileImport(onReview: (b: ReviewBatch) => void) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function run(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    const items: ReviewBatch["items"] = [];
    const errors: string[] = [];
    const notes: string[] = [];
    for (const file of files.slice(0, 10)) {
      try {
        const res = await importFromFile(file);
        items.push(...res.samples);
        if (res.note) notes.push(files.length > 1 ? `${file.name}: ${res.note}` : res.note);
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof ClientApiError ? err.message : "Couldn’t import this file."}`);
      }
    }
    if (files.length > 10) errors.push("Only the first 10 files were imported. Upload the rest in another batch.");
    setBusy(false);
    if (!items.length) {
      toast(errors[0] ?? "No posts found in those files", "error");
      return;
    }
    onReview({ source: "upload", items: items.slice(0, 100), errors, note: notes.join(" ") || undefined });
  }

  return { busy, run };
}

/* ── 1. LinkedIn ──────────────────────────────────────────── */

function LinkedInCard({ profile, onReview }: { profile: BrandProfile; onReview: (b: ReviewBatch) => void }) {
  const caps = useCapabilities();
  const csvRef = useRef<HTMLInputElement>(null);
  const { busy, run } = useFileImport((b) => onReview({ ...b, source: "linkedin" }));

  return (
    <Card className="flex flex-col p-5">
      <MethodHeader
        n={1}
        icon={<LinkedInIcon className="size-[18px] text-linkedin" />}
        title="Connect LinkedIn"
        description="Link your profile, then import your posts from LinkedIn’s official data export."
      />

      <div className="mt-4 rounded-xl border border-line bg-canvas/70 p-3">
        {profile.linkedin ? (
          <div className="flex items-center gap-3">
            {profile.linkedin.picture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.linkedin.picture} alt="" className="size-9 rounded-full object-cover" />
            ) : (
              <span className="grid size-9 place-items-center rounded-full bg-linkedin text-[13px] font-semibold text-surface">
                {profile.linkedin.name.charAt(0)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">{profile.linkedin.name}</p>
              <p className="text-[11.5px] text-muted">Connected {formatRelative(profile.linkedin.connectedAt)}</p>
            </div>
            <Badge tone="green" dot className="ml-auto">
              Connected
            </Badge>
          </div>
        ) : caps === null ? (
          <div className="skeleton h-9 rounded-lg" />
        ) : caps.linkedin ? (
          <a
            href="/api/auth/linkedin/start?return=/app/brand-dna"
            className={buttonClass({ variant: "secondary", size: "sm", className: "w-full" })}
          >
            <LinkedInIcon className="size-3.5 text-linkedin" /> Connect with LinkedIn
          </a>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12.5px] font-medium text-ink-soft">LinkedIn sign-in</p>
              <Badge tone="neutral">Not set up</Badge>
            </div>
            <p className="mt-1 text-[11.5px] leading-snug text-muted">
              This deployment doesn’t have LinkedIn OAuth credentials yet. Uploading your export below works without it.
            </p>
          </div>
        )}
      </div>

      <p className="mt-3 flex gap-2 text-[11.5px] leading-relaxed text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-sage" />
        Sign-in shares only your name and profile photo. LinkedIn doesn’t let third-party apps read your posts, so we never claim to.
      </p>

      <Disclosure title="Bring your posts via data export" description="About 2 minutes · official LinkedIn feature" className="mt-3">
        <ol className="space-y-2 text-[12.5px] leading-relaxed text-ink-soft">
          {[
            "On LinkedIn, open Me → Settings & Privacy → Data privacy.",
            "Choose “Get a copy of your data”, then select “Want something in particular?”.",
            "Tick Posts (Shares) and request the archive.",
            "LinkedIn emails you a download link, usually within minutes.",
            "Unzip it and upload Shares.csv here.",
          ].map((s, i) => (
            <li key={s} className="flex gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-primary">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </Disclosure>

      <div className="mt-auto pt-4">
        <input
          ref={csvRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            run(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <Button
          variant="soft"
          className="w-full"
          loading={busy}
          leading={<FileUp className="size-4" />}
          onClick={() => csvRef.current?.click()}
        >
          Upload Shares.csv
        </Button>
      </div>
    </Card>
  );
}

/* ── 2. Upload / paste ────────────────────────────────────── */

function UploadCard({ onReview }: { onReview: (b: ReviewBatch) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [pasted, setPasted] = useState("");
  const { busy, run } = useFileImport(onReview);
  const toast = useToast();

  const pastedPosts = splitPasted(pasted);

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    run(Array.from(e.dataTransfer.files));
  }

  return (
    <Card className="flex flex-col p-5">
      <MethodHeader
        n={2}
        icon={<UploadCloud className="size-[18px]" />}
        title="Upload or paste posts"
        description="Drop in exports, docs or past posts. Several files at once is fine."
      />

      <div className="mt-4 flex gap-1 rounded-xl border border-line bg-cream/70 p-0.5" role="tablist">
        {(["upload", "paste"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-medium transition",
              mode === m ? "bg-surface text-ink shadow-soft" : "text-muted hover:text-ink",
            )}
          >
            {m === "upload" ? <FileUp className="size-3.5" /> : <ClipboardPaste className="size-3.5" />}
            {m === "upload" ? "Upload files" : "Paste text"}
          </button>
        ))}
      </div>

      {mode === "upload" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
          className={cn(
            "mt-3 flex min-h-[176px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-all duration-200",
            drag ? "scale-[1.01] border-primary bg-accent-soft" : "border-line-strong bg-canvas/50 hover:border-sage hover:bg-accent-soft/40",
          )}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              run(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          {busy ? (
            <>
              <span className="mb-3 size-8 animate-spin rounded-full border-2 border-accent border-t-primary" />
              <p className="text-[13px] font-medium text-ink">Reading your files…</p>
            </>
          ) : (
            <>
              <UploadCloud className={cn("mb-2 size-7 transition", drag ? "text-primary" : "text-sage")} />
              <p className="text-[13px] font-medium text-ink">Drop files or click to browse</p>
              <p className="mt-1 text-[11.5px] text-muted">TXT · CSV · PDF · DOCX — up to 5 MB each</p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col">
          <Textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={7}
            placeholder={"Paste one or more posts.\n\nSeparate posts with a line containing\n---"}
            className="flex-1 resize-none text-[13px]"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-muted">
              {pastedPosts.length} post{pastedPosts.length === 1 ? "" : "s"} detected
            </span>
            <Button
              size="sm"
              disabled={!pastedPosts.length}
              onClick={() => {
                const valid = pastedPosts.filter((p) => p.length >= 40);
                if (!valid.length) {
                  toast("Each post needs at least 40 characters", "error");
                  return;
                }
                onReview({
                  source: "paste",
                  items: valid.map((text) => ({ text, sourceLabel: "Pasted" })),
                  note: valid.length < pastedPosts.length ? `${pastedPosts.length - valid.length} very short snippet(s) were skipped.` : undefined,
                });
                setPasted("");
              }}
            >
              Review posts
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/* ── 3. Website URL ───────────────────────────────────────── */

function UrlCard({ onReview }: { onReview: (b: ReviewBatch) => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!url.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await importFromUrl(url.trim());
      onReview({ source: "url", items: res.samples, note: res.note });
      setUrl("");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Couldn’t import that page.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col p-5">
      <MethodHeader
        n={3}
        icon={<Globe className="size-[18px]" />}
        title="Import from a website"
        description="Point us at a blog post, newsletter issue or essay you wrote."
      />
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <Input
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError(null);
          }}
          placeholder="https://yourblog.com/my-best-essay"
          inputMode="url"
          aria-label="Website URL"
        />
        <Button type="submit" variant="secondary" className="mt-2.5 w-full" loading={busy} disabled={!url.trim()}>
          Find my writing
        </Button>
      </form>
      {error ? <p className="mt-3 rounded-xl bg-danger-soft/70 p-3 text-[12.5px] leading-relaxed text-danger">{error}</p> : null}

      <div className="mt-auto space-y-2 pt-4 text-[11.5px] leading-relaxed text-muted">
        <p className="flex gap-2">
          <Info className="mt-0.5 size-3.5 shrink-0 text-sage" />
          We read one public page, respect robots.txt, and never log in or crawl. Social profile pages can’t be imported.
        </p>
        <p className="flex gap-2">
          <Info className="mt-0.5 size-3.5 shrink-0 text-sage" />
          Pages built entirely with JavaScript may not expose their text. Paste it instead.
        </p>
      </div>
    </Card>
  );
}
