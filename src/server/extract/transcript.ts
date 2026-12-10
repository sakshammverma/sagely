import "server-only";
import type { DetectedSource, TranscriptStatus } from "@/lib/types";
import { transcriptProvider } from "../config";

/**
 * Transcript provider boundary.
 *
 * No provider ships enabled. Platforms don't offer a general-purpose public
 * transcript API (YouTube's captions API only serves videos you own, via
 * OAuth; Instagram offers none), so plug in a service you are licensed to use:
 *
 *   TRANSCRIPT_PROVIDER_URL   POST endpoint receiving {"url": "..."} and
 *                             returning {"text": "..."} (or 404 when none)
 *   TRANSCRIPT_PROVIDER_KEY   sent as "Authorization: Bearer <key>"
 *
 * When nothing is configured the UI asks the user to paste the transcript or
 * upload a caption file — we never pretend extraction happened.
 */

export type TranscriptResult = { status: TranscriptStatus; text: string | null; message: string };

export async function getTranscript(source: DetectedSource): Promise<TranscriptResult> {
  const provider = transcriptProvider();

  if (!provider) {
    return {
      status: "not_configured",
      text: null,
      message:
        source.platform === "instagram"
          ? "Instagram doesn’t share Reel transcripts with other apps. Paste what’s said in the Reel, or upload a caption file."
          : "Automatic transcripts aren’t enabled on this workspace yet. Paste the transcript or upload a caption file (.srt, .vtt, .txt) — creators can download captions from YouTube Studio.",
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
    return { status: "available", text: text.slice(0, 120_000), message: "Transcript extracted." };
  } catch (err) {
    console.error("[transcript] provider failed", err);
    return {
      status: "unavailable",
      text: null,
      message: "We couldn’t retrieve a transcript right now. Paste it or upload captions to continue.",
    };
  }
}
