"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, FileText, Link2, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Input, Label, Textarea, fieldClass } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/interactive";
import { SourceIcon, sourceLabel } from "@/components/ui/platform-icons";
import { captionsToText } from "@/lib/captions";
import { MEDIA_ACCEPT, TranscribeError, isMediaFile, transcribeMediaFile } from "@/lib/audio-transcribe";
import { useCapabilities } from "@/lib/use-capabilities";
import { describeSource, detectSource } from "@/lib/platforms";
import type { ApiErrorBody, DetectedSource, SourceMetadata, TranscriptStatus } from "@/lib/types";
import { cn, wordCount } from "@/lib/utils";
import { SampleThumb } from "./sample-thumb";
import { SaveReelButton } from "@/components/feed/save-reel-button";

/** What /api/analyze and /api/generate accept. */
const MIN_WORDS = 15;
const MIN_CHARS = 40;
const MAX_CHARS = 120_000;

function checkTranscript(text: string): { ok: boolean; note: string } {
  const words = wordCount(text);
  const chars = text.trim().length;
  if (chars > MAX_CHARS) {
    return { ok: false, note: `Too long: ${chars.toLocaleString()} of ${MAX_CHARS.toLocaleString()} characters` };
  }
  if (words < MIN_WORDS || chars < MIN_CHARS) {
    return { ok: false, note: words ? `${words} ${words === 1 ? "word" : "words"} · at least ${MIN_WORDS} needed` : `At least ${MIN_WORDS} words` };
  }
  return { ok: true, note: `${words.toLocaleString()} words` };
}

export type SourceState = {
  url: string;
  detected: DetectedSource | null;
  metadata: SourceMetadata | null;
  transcriptStatus: TranscriptStatus | null;
  transcriptMessage: string;
  sampleKey: string | null;
};

export function SourcePanel({
  source,
  transcript,
  extracting,
  error,
  onExtract,
  onManualTranscript,
  onReset,
}: {
  source: SourceState;
  transcript: string;
  extracting: boolean;
  error: ApiErrorBody | null;
  onExtract: (url: string) => void;
  onManualTranscript: (text: string, title: string | null) => void;
  onReset: () => void;
}) {
  const [mode, setMode] = useState<"link" | "text">("link");
  const [url, setUrl] = useState(source.url);
  const [syncedUrl, setSyncedUrl] = useState(source.url);
  if (source.url !== syncedUrl) {
    // A link can arrive from outside the field (?url=…), and starting over clears it.
    setSyncedUrl(source.url);
    setUrl(source.url);
  }
  const live = detectSource(url);
  const hasSource = Boolean(source.detected || source.sampleKey || transcript);

  // Starting over removes the button that was pressed, so hand focus to the empty form.
  const formRef = useRef<HTMLDivElement>(null);
  const hadSource = useRef(hasSource);
  useEffect(() => {
    if (hadSource.current && !hasSource && !extracting) {
      formRef.current?.querySelector<HTMLElement>("[data-panel]:not([hidden]) :is(input, textarea):not([type=file])")?.focus();
    }
    hadSource.current = hasSource;
  }, [hasSource, extracting]);

  if (hasSource && !extracting) {
    return (
      <Card className="overflow-hidden">
        <SourceCard source={source} transcript={transcript} onReset={onReset} />
        {!transcript ? (
          <TranscriptFallback
            status={source.transcriptStatus}
            message={source.transcriptMessage}
            onSubmit={(t) => onManualTranscript(t, source.metadata?.title ?? null)}
          />
        ) : null}
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Source</h2>
          <p className="text-[12.5px] text-muted">YouTube videos, Shorts or Instagram Reels</p>
        </div>
        <Segmented
          size="sm"
          value={mode}
          onChange={setMode}
          ariaLabel="Input type"
          options={[
            { value: "link", label: "Link", icon: <Link2 className="size-3.5" /> },
            { value: "text", label: "Text", icon: <FileText className="size-3.5" /> },
          ]}
        />
      </div>

      <div ref={formRef}>
        <form
          data-panel
          hidden={mode !== "link"}
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim()) onExtract(url.trim());
          }}
        >
          <div className="relative">
            <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
              {live ? <SourceIcon platform={live.platform} /> : <Link2 className="size-4 text-faint" />}
            </div>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              readOnly={extracting}
              placeholder="Paste a YouTube or Instagram link"
              className={cn(fieldClass, "h-12 pl-10 pr-3 text-[14.5px]")}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              aria-label="Video URL"
            />
          </div>
          <div role="status" className="mt-2 min-h-5 text-[12.5px]">
            {live ? (
              live.supported ? (
                <span className="inline-flex items-center gap-1.5 text-primary">
                  <Check className="size-3.5" /> {describeSource(live)} detected
                </span>
              ) : (
                <span className="text-warn">
                  {live.platform === "tiktok"
                    ? "TikTok isn’t supported yet — switch to Text and paste the transcript."
                    : live.platform === "unknown"
                      ? "Unsupported link. Use a YouTube or Instagram Reel URL, or paste text."
                      : `This ${sourceLabel(live.platform)} link is missing a video ID.`}
                </span>
              )
            ) : null}
          </div>
          {error ? <ErrorNote error={error} /> : null}
          <Button
            type="submit"
            size="lg"
            className="mt-3 w-full"
            loading={extracting}
            disabled={!url.trim() || (live !== null && !live.supported)}
            trailing={!extracting ? <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" /> : null}
          >
            {extracting ? "Reading the video…" : "Fetch video"}
          </Button>
          {extracting ? (
            <p role="status" className="mt-2 text-center text-[12.5px] text-muted">
              Transcribing usually takes under a minute. Long videos take longer.
            </p>
          ) : null}
        </form>
        {/* Stays mounted so switching to Link and back keeps pasted text. */}
        <div data-panel hidden={mode !== "text"}>
          <ManualText onSubmit={(t, title) => onManualTranscript(t, title)} />
        </div>
      </div>
    </Card>
  );
}

function ErrorNote({ error }: { error: ApiErrorBody }) {
  return (
    <div role="alert" className="mt-2 flex gap-2.5 rounded-xl border border-danger/20 bg-danger-soft/60 p-3 text-[13px] leading-snug text-danger">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}

function SourceCard({ source, transcript, onReset }: { source: SourceState; transcript: string; onReset: () => void }) {
  const m = source.metadata;
  const d = source.detected;
  const status = source.transcriptStatus;
  const [brokenThumb, setBrokenThumb] = useState<string | null>(null);
  return (
    <div className="flex gap-4 p-4 sm:p-5">
      <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-xl border border-line bg-cream sm:w-40">
        {source.sampleKey ? (
          <SampleThumb sampleKey={source.sampleKey} />
        ) : m?.thumbnailUrl && m.thumbnailUrl !== brokenThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={m.thumbnailUrl}
            alt=""
            className="size-full object-cover"
            referrerPolicy="no-referrer"
            onError={() => setBrokenThumb(m.thumbnailUrl)}
          />
        ) : (
          <div className="grid size-full place-items-center">
            {d ? <SourceIcon platform={d.platform} className="size-6 opacity-60" /> : <FileText className="size-6 text-faint" />}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {d ? (
              <Badge tone="neutral" className="gap-1">
                <SourceIcon platform={d.platform} className="size-3" /> {describeSource(d)}
              </Badge>
            ) : (
              <Badge tone="neutral">Text</Badge>
            )}
            {source.sampleKey ? <Badge tone="warn">Sample</Badge> : null}
          </div>
          <button
            type="button"
            onClick={onReset}
            className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-cream hover:text-ink"
            aria-label="Start over with a different source"
            title="Use a different source"
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 line-clamp-2 text-[14px] font-medium leading-snug text-ink">
          {m?.title ?? (d ? "Title unavailable" : "Pasted text")}
        </p>
        {m?.author ? <p className="mt-0.5 truncate text-[12.5px] text-muted">{m.author}</p> : null}
        {d && m?.provider === "none" && d.platform === "instagram" && !source.sampleKey ? (
          <p className="mt-0.5 text-[11.5px] text-faint">Instagram doesn’t share a preview for this Reel</p>
        ) : null}
        {d?.supported && d.id && !source.sampleKey && source.url ? (
          <div className="mt-2">
            <SaveReelButton url={source.url} />
          </div>
        ) : null}
        {transcript && status === "available" && source.transcriptMessage ? (
          <p className="mt-2 text-[12px] leading-snug text-muted">{source.transcriptMessage}</p>
        ) : null}
        <div className="mt-2 text-[12px]">
          {transcript ? (
            <span className="inline-flex items-center gap-1.5 text-primary">
              <Check className="size-3.5" />
              {status === "available" ? "Transcript extracted" : source.sampleKey ? "Sample transcript" : "Transcript added"} ·{" "}
              {wordCount(transcript).toLocaleString()} words
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-warn">
              <AlertTriangle className="size-3.5" /> Transcript needed
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function TranscriptFallback({
  status,
  message,
  onSubmit,
}: {
  status: TranscriptStatus | null;
  message: string;
  onSubmit: (t: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const file = useTranscriptFile(setText);
  const check = checkTranscript(text);

  return (
    <div className="border-t border-line bg-canvas/50 p-4 sm:p-5">
      <p className="text-[13px] leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">
          {status === "unavailable" ? "No transcript found. " : "Add the transcript to continue. "}
        </span>
        {message}
        {file.audio ? " Or upload the audio/video file and we’ll transcribe it." : null}
      </p>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        readOnly={file.busy}
        rows={6}
        className="mt-3 text-[13.5px]"
        placeholder="Paste the transcript or what’s said in the video…"
        aria-label="Transcript"
        aria-describedby={`${id}-note`}
      />
      <p id={`${id}-note`} className="mt-1.5 text-[12px] text-muted">{check.note}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          {file.input}
          <Button variant="ghost" size="sm" loading={file.busy} leading={<Upload className="size-3.5" />} onClick={file.pick}>
            {file.audio ? "Upload audio, video or captions" : "Upload .srt, .vtt or .txt"}
          </Button>
        </div>
        <Button size="sm" disabled={!check.ok || file.busy} onClick={() => onSubmit(text.trim())}>
          Use transcript
        </Button>
      </div>
      <FileStatus status={file.status} />
    </div>
  );
}

function ManualText({ onSubmit }: { onSubmit: (t: string, title: string | null) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const file = useTranscriptFile(setText);
  const check = checkTranscript(text);
  return (
    <div>
      <Label htmlFor={`${id}-title`}>Title (optional)</Label>
      <Input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} autoComplete="off" />
      <Label htmlFor={`${id}-text`} className="mt-3">
        Text
      </Label>
      <Textarea
        id={`${id}-text`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        readOnly={file.busy}
        rows={8}
        placeholder="Paste a transcript, a talk, a podcast segment or your notes…"
        className="text-[13.5px]"
        aria-describedby={`${id}-note`}
      />
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-[12px] text-muted">
        <span id={`${id}-note`}>{check.note}</span>
        {file.input}
        <button
          type="button"
          disabled={file.busy}
          className="inline-flex min-h-8 items-center gap-1 hover:text-ink disabled:opacity-60"
          onClick={file.pick}
        >
          <Upload className="size-3.5" /> {file.audio ? "Upload audio, video or file" : "Upload .srt, .vtt or .txt"}
        </button>
      </div>
      <FileStatus status={file.status} />
      <Button
        size="lg"
        className="mt-3 w-full"
        disabled={!check.ok || file.busy}
        onClick={() => onSubmit(text.trim(), title.trim() || null)}
      >
        Use this text
      </Button>
    </div>
  );
}

type FileState = { text: string; tone: "info" | "error" } | null;

function FileStatus({ status }: { status: FileState }) {
  return (
    <p
      role="status"
      className={cn("break-words text-[12px] leading-snug", status && "mt-1.5", status?.tone === "error" ? "text-danger" : "text-muted")}
    >
      {status?.text}
    </p>
  );
}

const TEXT_ACCEPT = ".txt,.srt,.vtt,text/plain,text/vtt";

/**
 * File picker shared by both transcript inputs: caption/text files are read
 * locally; audio and video are transcribed with Whisper when configured.
 */
function useTranscriptFile(setText: (update: (current: string) => string) => void) {
  const caps = useCapabilities();
  const audio = caps?.audioTranscription ?? false;
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<FileState>(null);
  const lastFileText = useRef("");

  /** A new file replaces the previous file's text, but is added after anything typed by hand. */
  function insert(text: string) {
    const previous = lastFileText.current;
    lastFileText.current = text;
    setText((current) => (current.trim() && current !== previous ? `${current.trimEnd()}\n\n${text}` : text));
  }

  async function onFile(f: File) {
    if (isMediaFile(f)) {
      if (!audio) {
        setStatus({ text: "Audio transcription isn’t enabled on this server", tone: "error" });
        return;
      }
      setBusy(true);
      setStatus({ text: "Reading audio…", tone: "info" });
      try {
        const text = await transcribeMediaFile(f, (done, total) =>
          setStatus({ text: `Transcribing… ${Math.round((done / total) * 100)}%`, tone: "info" }),
        );
        insert(text);
        setStatus({ text: `Transcribed ${f.name}`, tone: "info" });
      } catch (err) {
        setStatus({ text: err instanceof TranscribeError ? err.message : "Transcription failed. Please retry.", tone: "error" });
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!/\.(txt|srt|vtt|md)$/i.test(f.name) && !f.type.startsWith("text/")) {
      setStatus({ text: "That file type isn’t supported. Use a .txt, .srt or .vtt file.", tone: "error" });
      return;
    }
    if (f.size > 2_000_000) {
      setStatus({ text: "File too large (max 2 MB)", tone: "error" });
      return;
    }
    try {
      const text = captionsToText(await f.text());
      if (!text) {
        setStatus({ text: `No text found in ${f.name}`, tone: "error" });
        return;
      }
      insert(text);
      setStatus({ text: `Added ${f.name}`, tone: "info" });
    } catch {
      setStatus({ text: `Couldn’t read ${f.name}. Please try again.`, tone: "error" });
    }
  }

  const input = (
    <input
      ref={ref}
      type="file"
      accept={audio ? `${TEXT_ACCEPT},${MEDIA_ACCEPT}` : TEXT_ACCEPT}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void onFile(f);
      }}
    />
  );
  return { input, pick: () => ref.current?.click(), busy, status, audio };
}
