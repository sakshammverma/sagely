import type { ContentFormat, HookCategory, PublishedPost, TargetPlatform, WritingStyle } from "@/lib/types";

/**
 * EXAMPLE DATA — used only by the "Preview with example data" toggle on the
 * Performance page. Never written to the store; the UI shows a prominent
 * banner whenever it is rendered. Fictional posts and numbers.
 */

type Row = [
  daysAgo: number,
  hour: number,
  platform: TargetPlatform,
  hook: string,
  topic: string,
  hookCategory: HookCategory,
  format: ContentFormat,
  style: WritingStyle,
  impressions: number,
  likes: number,
  comments: number,
  shares: number,
  bodyChars: number,
  hasImage?: boolean,
];

const ROWS: Row[] = [
  [3, 9, "linkedin", "I shipped an LLM feature to 40k users. The model was the easy part.", "AI engineering", "personal", "long-story", "brand", 14200, 612, 88, 41, 1450],
  [5, 8, "x", "Evals are not optional. They're the product.", "AI engineering", "contrarian", "short", "bold", 6100, 188, 22, 31, 180],
  [8, 9, "linkedin", "Most teams don't need a vector database.", "AI engineering", "contrarian", "bullets", "bold", 9800, 371, 64, 29, 1100],
  [11, 13, "linkedin", "What's the one productivity habit you'd never give up?", "Productivity", "question", "short", "conversational", 3100, 54, 19, 2, 420],
  [13, 9, "x", "3 prompts I use every day as an engineer:", "AI engineering", "number", "thread", "educational", 5400, 141, 9, 24, 900],
  [16, 10, "linkedin", "Last year I nearly quit my startup over a single spreadsheet.", "Lessons learned", "story", "long-story", "storytelling", 11900, 498, 97, 22, 1620],
  [19, 17, "linkedin", "5 tools that saved me 10 hours a week", "Productivity", "number", "bullets", "educational", 4300, 98, 8, 11, 880],
  [22, 9, "linkedin", "I spent two years building the wrong product.", "Lessons learned", "personal", "personal-story", "brand", 10400, 455, 71, 18, 1200],
  [25, 12, "x", "Do you still write code by hand?", "AI engineering", "question", "short", "conversational", 2900, 47, 14, 1, 90],
  [28, 9, "linkedin", "Here's why our AI agent failed in production:", "AI engineering", "curiosity", "educational", "professional", 7600, 254, 31, 19, 1300],
  [32, 15, "linkedin", "How do you plan your week?", "Productivity", "question", "short", "conversational", 2400, 39, 11, 1, 380],
  [36, 9, "x", "I rewrote our onboarding in a weekend. Activation went from 31% to 52%.", "Growth", "personal", "short", "brand", 7200, 266, 29, 38, 160],
  [40, 8, "linkedin", "The hiring mistake I made three times before I noticed it.", "Leadership", "curiosity", "personal-story", "storytelling", 8100, 301, 58, 9, 1150],
  [45, 11, "linkedin", "A quick guide to writing better product specs", "Product", "other", "educational", "professional", 3600, 71, 6, 8, 1500, true],
  [51, 9, "linkedin", "I hired a junior engineer who outperformed our seniors in 6 months.", "Leadership", "personal", "long-story", "brand", 9300, 389, 76, 12, 1380],
  [57, 14, "x", "Should startups still blog in 2026?", "Growth", "question", "short", "conversational", 2100, 28, 9, 2, 70],
];

const filler =
  "Here is the part most people skip. We tested it with real users, wrote down what surprised us, and changed the plan twice. The result was simpler than we expected. ";

export function examplePosts(now = Date.now()): PublishedPost[] {
  return ROWS.map((r, i) => {
    const [daysAgo, hour, platform, hook, topic, hookCategory, format, style, impressions, likes, comments, shares, bodyChars, hasImage] = r;
    const d = new Date(now - daysAgo * 864e5);
    d.setHours(hour, 0, 0, 0);
    const body = filler.repeat(Math.ceil(bodyChars / filler.length)).slice(0, Math.max(0, bodyChars - hook.length));
    return {
      id: `example_${i}`,
      profileId: null,
      creationId: null,
      variantId: null,
      platform,
      content: `${hook}\n\n${body}`.trim(),
      hook,
      topic,
      format,
      hookCategory,
      style,
      hasImage: Boolean(hasImage),
      publishedAt: d.toISOString(),
      sourceUrl: null,
      settings: null,
      metrics: { impressions, likes, comments, shares, clicks: null },
      metricsSource: "manual",
      metricsUpdatedAt: d.toISOString(),
      createdAt: d.toISOString(),
    };
  });
}
