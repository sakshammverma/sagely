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
  ownership: "mine",
};

export function labelFor<T extends string>(list: { value: T; label: string }[], v: T): string {
  return list.find((x) => x.value === v)?.label ?? v;
}

export const HOOK_CATEGORIES: { value: import("./types").HookCategory; label: string; example: string }[] = [
  { value: "curiosity", label: "Curiosity", example: "The one question that rewrote our roadmap." },
  { value: "contrarian", label: "Contrarian", example: "Your audience is not your market." },
  { value: "personal", label: "Personal experience", example: "I spent two years chasing followers." },
  { value: "question", label: "Question", example: "What would you do with 10 more hours a week?" },
  { value: "number", label: "Number / statistic", example: "40,000 followers. 11 customers." },
  { value: "story", label: "Story opener", example: "It was 2 a.m. when the email came in." },
  { value: "other", label: "Other", example: "" },
];

export const FORMATS: { value: import("./types").ContentFormat; label: string }[] = [
  { value: "short", label: "Short-form" },
  { value: "long-story", label: "Long-form story" },
  { value: "bullets", label: "Bullet points" },
  { value: "educational", label: "Educational" },
  { value: "personal-story", label: "Personal story" },
  { value: "thread", label: "X thread" },
  { value: "image", label: "Image-supported" },
];
