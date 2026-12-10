import type {
  ContentLength,
  CtaPreference,
  EmojiPreference,
  GenerationSettings,
  PostObjective,
  WritingStyle,
} from "./types";

export const STYLES: { value: WritingStyle; label: string; description: string; pro?: boolean }[] = [
  { value: "brand", label: "My Brand Voice", description: "Writes like you, using your Brand DNA.", pro: true },
  { value: "conversational", label: "Conversational", description: "Warm, plain-spoken, like talking to a peer." },
  { value: "professional", label: "Professional", description: "Polished and credible without being stiff." },
  { value: "educational", label: "Educational", description: "Teaches a framework with clear takeaways." },
  { value: "storytelling", label: "Storytelling", description: "Narrative arc: tension, turn, lesson.", pro: true },
  { value: "bold", label: "Bold", description: "Contrarian, punchy, opinionated.", pro: true },
  { value: "founder", label: "Founder-style", description: "Candid build-in-public voice with numbers.", pro: true },
];

export const OBJECTIVES: { value: PostObjective; label: string }[] = [
  { value: "engagement", label: "Engagement" },
  { value: "authority", label: "Authority" },
  { value: "leads", label: "Leads" },
  { value: "education", label: "Education" },
  { value: "branding", label: "Personal brand" },
];

export const LENGTHS: { value: ContentLength; label: string }[] = [
  { value: "short", label: "Short" },
  { value: "medium", label: "Medium" },
  { value: "long", label: "Long" },
];

export const EMOJI: { value: EmojiPreference; label: string }[] = [
  { value: "none", label: "None" },
  { value: "minimal", label: "Minimal" },
  { value: "expressive", label: "Expressive" },
];

export const CTAS: { value: CtaPreference; label: string }[] = [
  { value: "none", label: "No CTA" },
  { value: "soft", label: "Soft question" },
  { value: "direct", label: "Direct ask" },
];

export const DEFAULT_SETTINGS: GenerationSettings = {
  platform: "both",
  style: "conversational",
  objective: "engagement",
  length: "medium",
  emoji: "minimal",
  cta: "soft",
  includeHashtags: true,
  xFormat: "thread",
  variations: 2,
};

export function labelFor<T extends string>(list: { value: T; label: string }[], v: T): string {
  return list.find((x) => x.value === v)?.label ?? v;
}
