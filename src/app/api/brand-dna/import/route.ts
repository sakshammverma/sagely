import * as z from "zod/v4";
import { importFile, importUrl, MAX_FILE_BYTES } from "@/server/brand/importers";
import { guardUsage } from "@/server/ai/guard";
import { ApiError, handle, readJson } from "@/server/http";

export const maxDuration = 30;

const UrlBody = z.object({ url: z.string().trim().min(4).max(2048) });

/**
 * Imports writing samples from an uploaded file (TXT, CSV, PDF, DOCX) or a
 * public web page. Returns candidates for the user to review — nothing is
 * stored server-side.
 */
export async function POST(req: Request) {
  return handle(async () => {
    await guardUsage(req, "fetch");
    const type = req.headers.get("content-type") ?? "";

    if (type.includes("multipart/form-data")) {
      const len = Number(req.headers.get("content-length") ?? 0);
      if (len > MAX_FILE_BYTES + 64 * 1024) throw new ApiError("invalid_request", "That file is larger than 5 MB.");
      let form: FormData;
      try {
        form = await req.formData();
      } catch {
        throw new ApiError("invalid_request", "Upload couldn’t be read. Please try again.");
      }
      const file = form.get("file");
      if (!(file instanceof File)) throw new ApiError("invalid_request", "No file was uploaded.");
      const result = await importFile(file);
      return Response.json({ ok: true, ...result });
    }

    const { url } = await readJson(req, UrlBody);
    const result = await importUrl(url);
    return Response.json({ ok: true, ...result });
  });
}
