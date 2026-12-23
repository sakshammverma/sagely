"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, FileUp, Globe, Info, ShieldCheck, UploadCloud } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, Input, Textarea } from "@/components/ui/primitives";
import { Disclosure, Segmented } from "@/components/ui/interactive";
import { LinkedInIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useCapabilities } from "@/lib/use-capabilities";
import type { BrandProfile } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";
import { ClientApiError, importFromFile, importFromUrl, splitPasted } from "./api";
import { useDraft } from "./drafts";
import type { ReviewBatch } from "./review-dialog";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Shorter snippets say too little about a voice, and the store ignores them. */
const MIN_CHARS = 40;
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
      <UploadCard profile={profile} onReview={onReview} />
      <UrlCard profile={profile} onReview={onReview} />
    </div>
  );
}

function MethodHeader({ n, icon, title, description }: { n: number; icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-primary">{icon}</div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Method {n}</p>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p>
      </div>
    </div>
  );
}

/* ── Shared: run file imports and hand off for review ─────── */

function useFileImport(onReview: (b: ReviewBatch) => void) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const toast = useToast();

  async function run(files: File[]) {
    if (!files.length || running.current) return;
    running.current = true;
    setBusy(true);
    const items: ReviewBatch["items"] = [];
    const errors: string[] = [];
    const notes: string[] = [];
    for (const file of files.slice(0, 10)) {
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name}: That file is larger than 5 MB. Split it up and try again.`);
        continue;
      }
      try {
        const res = await importFromFile(file);
        items.push(...res.samples);
        if (res.note) notes.push(files.length > 1 ? `${file.name}: ${res.note}` : res.note);
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof ClientApiError ? err.message : "Couldn’t import this file."}`);
      }
    }
    if (files.length > 10) errors.push("Only the first 10 files were imported. Upload the rest in another batch.");
    if (items.length > 100) errors.push(`We found ${items.length} posts and kept the first 100. Upload a smaller file to choose from the rest.`);
    running.current = false;
    setBusy(false);
    if (!items.length) {
      const more = errors.length - 1;
      toast((errors[0] ?? "No posts found in those files") + (more > 0 ? ` (and ${more} more problem${more === 1 ? "" : "s"})` : ""), "error");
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
  const [brokenPicture, setBrokenPicture] = useState<string | null>(null);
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
            {profile.linkedin.picture && profile.linkedin.picture !== brokenPicture ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.linkedin.picture}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover"
                // LinkedIn's photo links expire.
                onError={() => setBrokenPicture(profile.linkedin?.picture ?? null)}
              />
            ) : (
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-linkedin text-[13px] font-semibold text-surface">
                {profile.linkedin.name.charAt(0)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink">{profile.linkedin.name}</p>
              <p className="text-[11.5px] text-muted">Connected {formatRelative(profile.linkedin.connectedAt)}</p>
            </div>
            <Badge tone="green" dot className="ml-auto shrink-0">
              Connected
            </Badge>
          </div>
        ) : caps === null ? (
          <div className="skeleton h-9 rounded-lg" />
        ) : caps.linkedin ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- OAuth redirect route, needs a full navigation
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

function UploadCard({ profile, onReview }: { profile: BrandProfile; onReview: (b: ReviewBatch) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [draft, setPasted] = useDraft(`paste:${profile.id}`);
  const pasted = draft ?? "";
  const hintId = useId();
  const { busy, run } = useFileImport(onReview);

  const pastedPosts = splitPasted(pasted);
  const valid = pastedPosts.filter((p) => p.length >= MIN_CHARS);
  const short = pastedPosts.length - valid.length;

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

      <Segmented
        stretch
        className="mt-4"
        value={mode}
        onChange={setMode}
        ariaLabel="How to add posts"
        options={[
          { value: "upload", label: "Upload files", icon: <FileUp className="size-3.5" /> },
          { value: "paste", label: "Paste text", icon: <ClipboardPaste className="size-3.5" /> },
        ]}
      />

      {mode === "upload" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDrag(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
          }}
          onDrop={onDrop}
          className="mt-3 flex flex-1 flex-col"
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
          <button
            type="button"
            aria-disabled={busy}
            onClick={() => {
              if (!busy) inputRef.current?.click();
            }}
            className={cn(
              "flex min-h-[176px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-all duration-200",
              busy ? "cursor-progress" : "cursor-pointer",
              drag ? "scale-[1.01] border-primary bg-accent-soft" : "border-line-strong bg-canvas/50 hover:border-sage hover:bg-accent-soft/40",
            )}
          >
            {busy ? (
              <>
                <span className="mb-3 size-8 animate-spin rounded-full border-2 border-accent border-t-primary" aria-hidden />
                <span className="text-[13px] font-medium text-ink">Reading your files…</span>
              </>
            ) : (
              <>
                <UploadCloud className={cn("mb-2 size-7 transition", drag ? "text-primary" : "text-sage")} aria-hidden />
                <span className="text-[13px] font-medium text-ink">Drop files or click to browse</span>
                <span className="mt-1 text-[11.5px] text-muted">TXT · CSV · PDF · DOCX — up to 10 files, 5 MB each</span>
              </>
            )}
          </button>
          <span role="status" className="sr-only">
            {busy ? "Reading your files…" : ""}
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-1 flex-col">
          <Textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value || null)}
            rows={7}
            placeholder={"Paste one or more posts.\n\nSeparate posts with a line containing\n---"}
            className="flex-1 resize-none text-[13px]"
            aria-label="Posts to add"
            aria-describedby={hintId}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span id={hintId} className="text-[11.5px] text-muted">
              {valid.length} post{valid.length === 1 ? "" : "s"} ready
              {short ? (
                <span className="text-warn">
                  {" "}
                  · {short} too short (each needs {MIN_CHARS} characters)
                </span>
              ) : null}
            </span>
            <Button
              size="sm"
              disabled={!valid.length}
              onClick={() =>
                onReview({
                  source: "paste",
                  items: valid.map((text) => ({ text, sourceLabel: "Pasted" })),
                  note: short ? `${short} snippet${short === 1 ? "" : "s"} under ${MIN_CHARS} characters left out.` : undefined,
                  onAdded: () => setPasted(null),
                })
              }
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

function UrlCard({ profile, onReview }: { profile: BrandProfile; onReview: (b: ReviewBatch) => void }) {
  const [draft, setUrl] = useDraft(`url:${profile.id}`);
  const url = draft ?? "";
  const errorId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await importFromUrl(url.trim());
      if (res.samples.length) onReview({ source: "url", items: res.samples, note: res.note, onAdded: () => setUrl(null) });
      else setError("We couldn’t find any writing on that page. Try another link, or paste the text instead.");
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
          readOnly={busy}
          onChange={(e) => {
            setUrl(e.target.value || null);
            setError(null);
          }}
          placeholder="https://yourblog.com/my-best-essay"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={2048}
          aria-label="Website URL"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <Button type="submit" variant="secondary" className="mt-2.5 w-full" loading={busy} disabled={!url.trim()}>
          Find my writing
        </Button>
      </form>
      {error ? <p id={errorId} role="alert" className="mt-3 rounded-xl bg-danger-soft/70 p-3 text-[12.5px] leading-relaxed text-danger">{error}</p> : null}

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
