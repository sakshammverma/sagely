import "server-only";
import { GROQ_API_KEY, GROQ_TRANSCRIBE_MODEL, isAudioTranscriptionConfigured } from "../config";
import { ApiError } from "../http";

/**
 * Speech-to-text for audio the user uploads themselves, via Groq's hosted
 * Whisper (free tier: ~8 hours of audio per day). The browser decodes the
 * file and sends short 16 kHz mono WAV chunks, so each request stays small.
 */
export async function transcribeAudioChunk(file: Blob, prompt?: string): Promise<string> {
  if (!isAudioTranscriptionConfigured()) {
    throw new ApiError("not_configured", "Audio transcription isn’t available yet. Paste the transcript instead.");
  }

  const form = new FormData();
  form.append("file", file, "chunk.wav");
  form.append("model", GROQ_TRANSCRIBE_MODEL);
  form.append("response_format", "json");
  form.append("temperature", "0");
  if (prompt) form.append("prompt", prompt.slice(-400));

  let res: Response;
  try {
    res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { authorization: `Bearer ${GROQ_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(120_000),
      cache: "no-store",
    });
  } catch (err) {
    console.error("[transcribe] network error", err);
    throw new ApiError("upstream_error", "Couldn’t reach the transcription service. Please retry.");
  }

  if (res.status === 429) {
    throw new ApiError("rate_limited", "We’ve hit today’s transcription capacity. Try again later, or paste the transcript.");
  }
  if (res.status === 401 || res.status === 403) {
    console.error("[transcribe] Groq rejected GROQ_API_KEY");
    throw new ApiError("not_configured", "Transcription is temporarily unavailable. Paste the transcript instead.");
  }
  if (!res.ok) {
    console.error("[transcribe] provider status", res.status, (await res.text().catch(() => "")).slice(0, 300));
    throw new ApiError("upstream_error", "Transcription failed. Try another file or paste the transcript.");
  }
  const body = (await res.json()) as { text?: unknown };
  return typeof body.text === "string" ? body.text.trim() : "";
}
