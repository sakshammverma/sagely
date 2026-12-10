import "server-only";
import * as z from "zod/v4";

/** Request-side schemas shared across AI routes. */

export const BrandDNASchema = z.object({
  summary: z.string(),
  personality: z.string(),
  personalityTraits: z.array(z.string()),
  toneTags: z.array(z.string()),
  tone: z.array(z.object({ left: z.string(), right: z.string(), value: z.number() })),
  sentenceStyle: z.object({ averageWords: z.number(), description: z.string() }),
  paragraphStyle: z.string(),
  hookPatterns: z.array(z.string()),
  storytelling: z.string(),
  personalExperience: z.enum(["rare", "occasional", "frequent"]),
  emojiUsage: z.enum(["none", "minimal", "moderate", "heavy"]),
  formatting: z.array(z.string()),
  ctaPatterns: z.array(z.string()),
  hashtagPreference: z.string(),
  professionalism: z.number(),
  vocabulary: z.object({
    favors: z.array(z.string()),
    avoids: z.array(z.string()),
    signaturePhrases: z.array(z.string()),
  }),
  exampleSentences: z.array(z.string()),
  dos: z.array(z.string()),
  donts: z.array(z.string()),
});

export const BrandContextSchema = z.object({
  profileName: z.string().max(120),
  dna: BrandDNASchema,
  notes: z.string().max(4000),
  sampleExcerpts: z.array(z.string().max(1200)).max(8),
  liked: z.array(z.string().max(600)).max(8),
  disliked: z.array(z.string().max(600)).max(8),
});

export const PerformanceContextSchema = z.object({
  sampleSize: z.number().int().min(0),
  bestHookCategories: z.array(z.string().max(80)).max(6),
  bestStyles: z.array(z.string().max(80)).max(6),
  bestFormats: z.array(z.string().max(80)).max(6),
  bestTopics: z.array(z.string().max(120)).max(6),
  topHooks: z.array(z.string().max(400)).max(6),
  observations: z.array(z.string().max(400)).max(8),
});
