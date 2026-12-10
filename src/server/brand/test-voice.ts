import "server-only";
import * as z from "zod/v4";
import type { BrandContext } from "@/lib/brand-context";
import { generateStructured } from "../ai/client";
import { brandVoiceBlock } from "../ai/context-blocks";

const PostSchema = z.object({ post: z.string() });

const PLATFORM_RULES = {
  linkedin:
    "Write one LinkedIn post (120–250 words). Strong first line that works before the “see more” cut, short paragraphs, a natural close. At most 3 hashtags, only if useful.",
  x: "Write one X post under 280 characters. Punchy, high information density, no hashtags unless essential.",
} as const;

const HONESTY =
  "Never invent personal facts, numbers, clients or anecdotes about the author. Where a personal example would naturally go, insert a bracketed placeholder such as [your example] or [a client story] instead.";

export async function testVoice(input: { topic: string; platform: "linkedin" | "x"; brand: BrandContext }) {
  const task = `Topic: ${input.topic}\n\n${PLATFORM_RULES[input.platform]}\nReturn only the post text in "post".`;

  const [generic, personalized] = await Promise.all([
    generateStructured({
      task: "brand_test_generic",
      schema: PostSchema,
      effort: "low",
      maxTokens: 4000,
      system: `You are a competent social media writer producing a standard, well-written post. ${HONESTY}`,
      content: task,
    }),
    generateStructured({
      task: "brand_test_personalized",
      schema: PostSchema,
      effort: "low",
      maxTokens: 4000,
      system: `You are a ghostwriter who writes exactly in the voice described below. ${HONESTY}\n\n${brandVoiceBlock(input.brand)}`,
      content: task,
    }),
  ]);

  return { generic: generic.post, personalized: personalized.post };
}
