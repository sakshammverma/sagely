import "server-only";
import * as z from "zod/v4";
import type { BrandDNA } from "@/lib/types";
import { generateStructured } from "../ai/client";
import { BrandDNASchema } from "../ai/schemas";

const SYSTEM = `You are an expert editor and linguist who distils a person's writing identity ("Brand DNA") from their own posts.

Principles:
- Evidence only. Every trait must be visible in the samples. Do not guess at things the samples don't show.
- Be specific, not generic. "Opens with a blunt number, then a one-line reversal" is useful; "engaging and authentic" is useless. Avoid traits that would apply to almost anyone.
- exampleSentences must be quoted VERBATIM from the samples (3–6 short, characteristic sentences).
- tone must contain exactly these four spectra, in this order, with value 0–100 (0 = left label, 100 = right label): Casual↔Formal, Reserved↔Bold, Analytical↔Emotional, Serious↔Playful. Use left/right labels exactly: "Casual"/"Formal", "Reserved"/"Bold", "Analytical"/"Emotional", "Serious"/"Playful".
- professionalism is 0 (very casual) to 100 (very formal).
- sentenceStyle.averageWords: estimate from the samples.
- vocabulary.favors: distinctive words/phrases they actually use repeatedly. vocabulary.avoids: patterns clearly absent that generic AI copy overuses (e.g. corporate buzzwords) — only where their writing makes that clear. signaturePhrases: recurring turns of phrase, verbatim, or empty if none.
- hookPatterns: describe the structure of their openings with a short real example in quotes.
- dos / donts: 4–6 each, concrete instructions a ghostwriter could follow.
- personality: a short evocative archetype name (2–4 words, e.g. "The Candid Operator"). personalityTraits: 3–5 adjectives or short phrases.
- toneTags: 3–5 short tags.
Write descriptions in second person-neutral, concise, editorial language.`;

export async function analyzeBrandDNA(input: {
  samples: string[];
  previousDNA?: BrandDNA;
  notes?: string;
  feedback?: { liked: string[]; disliked: string[] };
}): Promise<BrandDNA> {
  const samplesXml = input.samples.map((s, i) => `<sample n="${i + 1}">\n${s}\n</sample>`).join("\n");

  const refine = input.previousDNA
    ? `\n\nThis is a REFINEMENT. Their previous Brand DNA is below. Keep traits that the samples still support, update or replace anything contradicted by new evidence or feedback, and add newly visible patterns.\n<previous_dna>\n${JSON.stringify(input.previousDNA)}\n</previous_dna>`
    : "";
  const notes = input.notes?.trim()
    ? `\n\nThe user's own notes about their voice (treat as authoritative preferences; reflect them in dos/donts):\n<notes>\n${input.notes.trim()}\n</notes>`
    : "";
  const fb =
    input.feedback && (input.feedback.liked.length || input.feedback.disliked.length)
      ? `\n\nFeedback on AI-generated drafts in their voice:\n<approved>\n${input.feedback.liked.join("\n---\n")}\n</approved>\n<rejected>\n${input.feedback.disliked.join("\n---\n")}\n</rejected>\nUse approved drafts as weak positive evidence and rejected ones as signals of what to avoid. Never quote these as exampleSentences.`
      : "";

  return generateStructured({
    task: "brand_dna_analyze",
    schema: BrandDNASchema,
    system: SYSTEM,
    effort: "medium",
    content: `Here are ${input.samples.length} posts written by the same person.\n\n<samples>\n${samplesXml}\n</samples>${refine}${notes}${fb}\n\nReturn their Brand DNA.`,
  });
}

export const AnalyzeRequestSchema = z.object({
  samples: z.array(z.string().min(1).max(5000)).max(100),
  previousDNA: BrandDNASchema.optional(),
  notes: z.string().max(4000).optional(),
  feedback: z
    .object({ liked: z.array(z.string().max(600)).max(20), disliked: z.array(z.string().max(600)).max(20) })
    .optional(),
});
