import * as z from "zod/v4";
import { BrandContextSchema } from "@/server/ai/schemas";
import { testVoice } from "@/server/brand/test-voice";
import { guardUsage } from "@/server/ai/guard";
import { handle, readJson } from "@/server/http";

export const maxDuration = 90;

const Body = z.object({
  topic: z.string().trim().min(3).max(500),
  platform: z.enum(["linkedin", "x"]),
  brand: BrandContextSchema,
});

/** "Test my voice": the same brief written generically and in the user's Brand DNA. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, Body);
    await guardUsage(req, "text");
    const result = await testVoice(body);
    return Response.json({ ok: true, ...result });
  });
}
