"use client";

import type { ApiErrorBody } from "./types";

/**
 * Transcribes an audio or video file the user picked, in the browser:
 * decode → 16 kHz mono (what Whisper uses internally, so nothing is lost)
 * → ~90 s WAV chunks cut at quiet moments → /api/transcribe one by one.
 * The file itself never leaves the device; only the audio chunks are sent.
 */

const SAMPLE_RATE = 16_000;
const CHUNK_SECONDS = 90; // ≈2.9 MB per WAV chunk, under typical 4.5 MB body limits
const SEARCH_SECONDS = 4; // look this far back from a chunk boundary for a pause
const MAX_FILE_BYTES = 300 * 1024 * 1024;
const MAX_MINUTES = 60;

export const MEDIA_ACCEPT = "audio/*,video/*,.mp3,.m4a,.wav,.ogg,.webm,.flac,.mp4,.mov";

export function isMediaFile(f: File): boolean {
  return f.type.startsWith("audio/") || f.type.startsWith("video/") || /\.(mp3|m4a|wav|ogg|oga|webm|flac|mp4|mov|aac)$/i.test(f.name);
}

export class TranscribeError extends Error {}

export async function transcribeMediaFile(
  file: File,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new TranscribeError("That file is too large (max 300 MB). Try an audio-only export.");

  let samples: Float32Array;
  try {
    samples = await decodeToMono16k(await file.arrayBuffer());
  } catch {
    throw new TranscribeError("Couldn’t read audio from this file. Try an .mp3, .m4a, .wav or .mp4.");
  }
  const minutes = samples.length / SAMPLE_RATE / 60;
  if (minutes > MAX_MINUTES) throw new TranscribeError(`That recording is ${Math.round(minutes)} minutes long; the limit is ${MAX_MINUTES}.`);

  const chunks = splitAtPauses(samples).filter((c) => !isSilent(c));
  if (chunks.length === 0) throw new TranscribeError("No speech found in this file.");

  const parts: string[] = [];
  onProgress?.(0, chunks.length);
  for (let i = 0; i < chunks.length; i++) {
    const form = new FormData();
    form.append("file", encodeWav(chunks[i]), "chunk.wav");
    const context = parts.join(" ").slice(-400);
    if (context) form.append("prompt", context);

    const res = await fetch("/api/transcribe", { method: "POST", body: form });
    const body = (await res.json().catch(() => null)) as { ok: true; text: string } | { ok: false; error: ApiErrorBody } | null;
    if (!body || !body.ok) {
      throw new TranscribeError(body && !body.ok ? body.error.message : "Transcription failed. Please retry.");
    }
    if (body.text) parts.push(body.text);
    onProgress?.(i + 1, chunks.length);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

async function decodeToMono16k(data: ArrayBuffer): Promise<Float32Array> {
  // decodeAudioData resamples to the context's rate.
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await ctx.decodeAudioData(data);
  if (audio.numberOfChannels === 1) return audio.getChannelData(0);
  const mono = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const ch = audio.getChannelData(c);
    for (let i = 0; i < ch.length; i++) mono[i] += ch[i] / audio.numberOfChannels;
  }
  return mono;
}

/** Splits into ≤90 s chunks, cutting at the quietest 50 ms window near each boundary so words aren't split. */
function splitAtPauses(samples: Float32Array): Float32Array[] {
  const size = CHUNK_SECONDS * SAMPLE_RATE;
  const win = SAMPLE_RATE / 20;
  const chunks: Float32Array[] = [];
  let start = 0;
  while (samples.length - start > size) {
    const hardEnd = start + size;
    let cut = hardEnd;
    let quietest = Infinity;
    for (let w = hardEnd - SEARCH_SECONDS * SAMPLE_RATE; w + win <= hardEnd; w += win) {
      const e = energy(samples, w, w + win);
      if (e < quietest) {
        quietest = e;
        cut = w + win / 2;
      }
    }
    chunks.push(samples.subarray(start, cut));
    start = cut;
  }
  chunks.push(samples.subarray(start));
  return chunks;
}

function energy(s: Float32Array, from: number, to: number): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += s[i] * s[i];
  return sum / Math.max(1, to - from);
}

/** Whisper tends to invent text ("Thank you.") on silence, so silent chunks are skipped. */
function isSilent(chunk: Float32Array): boolean {
  if (chunk.length < SAMPLE_RATE / 2) return true;
  const win = SAMPLE_RATE / 10;
  for (let i = 0; i + win <= chunk.length; i += win) {
    if (energy(chunk, i, i + win) > 1e-5) return false; // ≈ -50 dBFS
  }
  return true;
}

function encodeWav(samples: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, SAMPLE_RATE, true);
  v.setUint32(28, SAMPLE_RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}
