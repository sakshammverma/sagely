"use client";

import { useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, FileText, Link2, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Textarea, fieldClass } from "@/components/ui/primitives";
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
  const live = detectSource(url);
  const hasSource = Boolean(source.detected || source.sampleKey || transcript);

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

      {mode === "link" ? (
        <form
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
              placeholder="Paste a YouTube or Instagram link"
              className={cn(fieldClass, "h-12 pl-10 pr-3 text-[14.5px]")}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              aria-label="Video URL"
            />
          </div>
          <div className="mt-2 min-h-5 text-[12.5px]">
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
        </form>
      ) : (
        <ManualText onSubmit={(t, title) => onManualTranscript(t, title)} />
      )}
    </Card>
  );
}

function ErrorNote({ error }: { error: ApiErrorBody }) {
  return (
    <div className="mt-2 flex gap-2.5 rounded-xl border border-danger/20 bg-danger-soft/60 p-3 text-[13px] leading-snug text-danger">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span>{error.message}</span>
    </div>
  );
}

function SourceCard({ source, transcript, onReset }: { source: SourceState; transcript: string; onReset: () => void }) {
  const m = source.metadata;
  const d = source.detected;
  const status = source.transcriptStatus;
  return (
    <div className="flex gap-4 p-4 sm:p-5">
      <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-xl border border-line bg-cream sm:w-40">
        {source.sampleKey ? (
          <SampleThumb sampleKey={source.sampleKey} />
        ) : m?.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.thumbnailUrl} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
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
          <p className="mt-0.5 text-[11.5px] text-faint">Instagram previews need Meta oEmbed access (not configured)</p>
        ) : null}
        {d?.supported && d.id && !source.sampleKey && source.url ? (
          <div className="mt-2">
            <SaveReelButton url={source.url} />
          </div>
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
  const [text, setText] = useState("");
  const file = useTranscriptFile(setText);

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
        rows={6}
        className="mt-3 text-[13.5px]"
        placeholder="Paste the transcript or what’s said in the video…"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          {file.input}
          <Button
            variant="ghost"
            size="sm"
            loading={file.busy}
            disabled={file.busy}
            leading={<Upload className="size-3.5" />}
            onClick={file.pick}
            className={file.status?.tone === "error" ? "text-warn" : undefined}
          >
            {file.status?.text ?? (file.audio ? "Upload audio, video or captions" : "Upload .srt, .vtt or .txt")}
          </Button>
        </div>
        <Button size="sm" disabled={wordCount(text) < 15} onClick={() => onSubmit(text.trim())}>
          Use transcript
        </Button>
      </div>
    </div>
  );
}

function ManualText({ onSubmit }: { onSubmit: (t: string, title: string | null) => void }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const file = useTranscriptFile(setText);
  const words = wordCount(text);
  return (
    <div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title (optional)"
        className={cn(fieldClass, "mb-2 h-10")}
      />
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder="Paste a transcript, a talk, a podcast segment or your notes…"
        className="text-[13.5px]"
      />
      <div className="mt-2 flex items-center justify-between text-[12px] text-muted">
        <span>{words ? `${words.toLocaleString()} words` : "At least ~15 words"}</span>
        {file.input}
        <button
          type="button"
          disabled={file.busy}
          className={cn("inline-flex items-center gap-1 hover:text-ink disabled:opacity-60", file.status?.tone === "error" && "text-warn")}
          onClick={file.pick}
        >
          <Upload className="size-3.5" />{" "}
          {file.status?.text ?? (file.audio ? "Upload audio, video or file" : "Upload file")}
        </button>
      </div>
      <Button size="lg" className="mt-3 w-full" disabled={words < 15} onClick={() => onSubmit(text.trim(), title.trim() || null)}>
        Use this text
      </Button>
    </div>
  );
}

const TEXT_ACCEPT = ".txt,.srt,.vtt,text/plain,text/vtt";

/**
 * File picker shared by both transcript inputs: caption/text files are read
 * locally; audio and video are transcribed with Whisper when configured.
 */
function useTranscriptFile(onText: (text: string) => void) {
  const caps = useCapabilities();
  const audio = caps?.audioTranscription ?? false;
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: "info" | "error" } | null>(null);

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
        onText(text);
        setStatus({ text: `Transcribed ${f.name}`, tone: "info" });
      } catch (err) {
        setStatus({ text: err instanceof TranscribeError ? err.message : "Transcription failed. Please retry.", tone: "error" });
      } finally {
        setBusy(false);
      }
      return;
    }
    if (f.size > 2_000_000) {
      setStatus({ text: "File too large (max 2 MB)", tone: "error" });
      return;
    }
    setStatus({ text: f.name, tone: "info" });
    onText(captionsToText(await f.text()));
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
