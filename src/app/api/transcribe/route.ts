import { transcribeAudioChunk } from "@/server/extract/transcribe-audio";
import { guardUsage } from "@/server/ai/guard";
import { ApiError, handle } from "@/server/http";

export const maxDuration = 120;

/** One chunk per request; the browser splits longer files (keeps bodies under hosting limits). */
const MAX_CHUNK_BYTES = 4 * 1024 * 1024;

/** Transcribes one audio chunk the user uploaded: multipart "file" (+ optional "prompt" for continuity). */
export async function POST(req: Request) {
  return handle(async () => {
    const length = Number(req.headers.get("content-length") ?? 0);
    if (length > MAX_CHUNK_BYTES + 64 * 1024) throw new ApiError("invalid_request", "Audio chunk is too large.");
    await guardUsage(req, "audio");

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError("invalid_request", "Expected a multipart upload.");
    }
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new ApiError("invalid_request", "No audio received.");
    if (file.size > MAX_CHUNK_BYTES) throw new ApiError("invalid_request", "Audio chunk is too large.");
    if (file.type && !file.type.startsWith("audio/")) throw new ApiError("invalid_request", "Expected an audio file.");
    const prompt = form.get("prompt");

    const text = await transcribeAudioChunk(file, typeof prompt === "string" ? prompt : undefined);
    return Response.json({ ok: true, text });
  });
}
