import { connection } from "next/server";
import { requireUser } from "@/server/auth";
import { ApiError, handle } from "@/server/http";
import { saveImage, mediaUrl, type MediaKind } from "@/server/media";
import { limit } from "@/server/rate-limit";

const KINDS: MediaKind[] = ["avatar", "cover", "room_photo"];

/** Upload an image (multipart: file, kind). Returns the media id + URL. Metadata is stripped. */
export async function POST(req: Request) {
  await connection();
  return handle(async () => {
    const user = await requireUser();
    await limit(`media-upload:${user.id}`, 30, 3600, "Too many uploads this hour. Try again later.");
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ApiError("invalid_request", "Expected a file upload.");
    }
    const file = form.get("file");
    const kind = String(form.get("kind") ?? "") as MediaKind;
    if (!(file instanceof File)) throw new ApiError("invalid_request", "No file was attached.");
    if (!KINDS.includes(kind)) throw new ApiError("invalid_request", "Unknown image type.");
    const id = await saveImage(user.id, kind, file);
    return Response.json({ ok: true, id, url: mediaUrl(id) });
  });
}
