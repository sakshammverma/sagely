import "server-only";
import type { DetectedSource, TranscriptStatus } from "@/lib/types";
import { ApiError } from "../http";
import { transcriptProvider } from "../config";
import { geminiAllowedHere } from "../region";
import { transcribeYouTube } from "./youtube-gemini";

/**
 * Transcript provider boundary.
 *
 * With GEMINI_API_KEY set, public YouTube videos are transcribed by Gemini,
 * which accepts YouTube links directly (see youtube-gemini.ts). Instagram offers
 * no equivalent, so Reels need pasted text or an uploaded file, unless you plug
 * in a service you are licensed to use. It takes priority when set:
 *
 *   TRANSCRIPT_PROVIDER_URL   POST endpoint receiving {"url": "..."} and
 *                             returning {"text": "..."} (or 404 when none)
 *   TRANSCRIPT_PROVIDER_KEY   sent as "Authorization: Bearer <key>"
 *
 * When nothing is configured the UI asks the user to paste the transcript or
 * upload a caption file — we never pretend extraction happened.
 */

export type TranscriptResult = { status: TranscriptStatus; text: string | null; message: string };

const MAX_CHARS = 120_000;

/** `beforeSpend` runs just before quota is used, so limits only count real transcriptions. */
export async function getTranscript(source: DetectedSource, beforeSpend: () => Promise<void>): Promise<TranscriptResult> {
  const provider = transcriptProvider();

  if (provider === "gemini" && source.platform === "youtube" && (await geminiAllowedHere())) {
    try {
      await beforeSpend();
    } catch (err) {
      // Over the limit: the video still loads, with the reason and a way to continue.
      if (err instanceof ApiError) return { status: "unavailable", text: null, message: `${err.message} You can also paste the transcript.` };
      throw err;
    }
    return fromVideo(await transcribeYouTube(source.normalizedUrl));
  }

  if (provider !== "http") {
    return {
      status: "not_configured",
      text: null,
      message:
        source.platform === "instagram"
          ? "Instagram doesn’t share Reel transcripts with other apps. Paste what’s said in the Reel, or upload a caption file."
          : "Automatic transcripts aren’t available for this video. Paste the transcript or upload a caption file (.srt, .vtt, .txt). Creators can download captions from YouTube Studio.",
    };
  }

  try {
    const res = await fetch(process.env.TRANSCRIPT_PROVIDER_URL!, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.TRANSCRIPT_PROVIDER_KEY
          ? { authorization: `Bearer ${process.env.TRANSCRIPT_PROVIDER_KEY}` }
          : {}),
      },
      body: JSON.stringify({ url: source.normalizedUrl }),
      signal: AbortSignal.timeout(30000),
      cache: "no-store",
    });
    if (res.status === 404) {
      return {
        status: "unavailable",
        text: null,
        message: "This video doesn’t have an accessible transcript. Paste the transcript or upload captions instead.",
      };
    }
    if (!res.ok) throw new Error(`provider status ${res.status}`);
    const body = (await res.json()) as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length < 40) {
      return {
        status: "unavailable",
        text: null,
        message: "The transcript came back empty. Paste the transcript or upload captions instead.",
      };
    }
    return { status: "available", text: text.slice(0, MAX_CHARS), message: "Transcript extracted." };
  } catch (err) {
    console.error("[transcript] provider failed", err);
    return {
      status: "unavailable",
      text: null,
      message: "We couldn’t retrieve a transcript right now. Paste it or upload captions to continue.",
    };
  }
}

function fromVideo(r: Awaited<ReturnType<typeof transcribeYouTube>>): TranscriptResult {
  switch (r.kind) {
    case "ok":
      if (r.text.length < 40) break;
      return {
        status: "available",
        text: r.text.slice(0, MAX_CHARS),
        message:
          r.partial || r.text.length > MAX_CHARS
            ? "This is a long video, so only the first part was transcribed."
            : "Transcribed automatically by AI. Check names and numbers before you publish.",
      };
    case "busy":
      return {
        status: "unavailable",
        text: null,
        message: "We’ve hit today’s video transcription capacity. Paste the transcript or upload captions, or try again later.",
      };
    case "failed":
      return {
        status: "unavailable",
        text: null,
        message: "We couldn’t transcribe this video. Paste the transcript or upload captions to continue.",
      };
  }
  return {
    status: "unavailable",
    text: null,
    message: "We couldn’t find any speech in this video. Paste what it says, or try a different one.",
  };
}
