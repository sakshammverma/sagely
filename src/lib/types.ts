/**
 * Domain model shared by the UI, API routes and storage layer.
 * Keep this file framework-free so it can move into a shared package later.
 */

export type SourcePlatform = "youtube" | "instagram" | "tiktok" | "unknown";
export type TargetPlatform = "linkedin" | "x";
export type PlatformChoice = "linkedin" | "x" | "both";

export type WritingStyle =
  | "brand" // "My Brand Voice" — uses the active Brand DNA profile
  | "professional"
  | "conversational"
  | "storytelling"
  | "educational"
  | "bold"
  | "founder";

export type PostObjective = "engagement" | "authority" | "leads" | "education" | "branding";
export type ContentLength = "short" | "medium" | "long";
export type EmojiPreference = "none" | "minimal" | "expressive";
export type CtaPreference = "none" | "soft" | "direct";

/* ── Source / extraction ──────────────────────────────────── */

export type DetectedSource = {
  platform: SourcePlatform;
  kind: "video" | "short" | "reel" | "post" | "unknown";
  /** Platform-specific id (YouTube video id, Instagram shortcode…) */
  id: string | null;
  normalizedUrl: string;
  /** Whether the app has an extraction path for this platform at all. */
  supported: boolean;
};

export type TranscriptStatus =
  | "available" // transcript retrieved from a provider
  | "not_configured" // no transcript provider is set up on this deployment
  | "unavailable" // provider ran but the video has no accessible transcript
  | "manual"; // user supplied text themselves

export type SourceMetadata = {
  title: string | null;
  author: string | null;
  thumbnailUrl: string | null;
  /** Where the metadata came from — shown to the user for transparency. */
  provider: "youtube-oembed" | "instagram-oembed" | "none";
};

export type ExtractResponse =
  | {
      ok: true;
      source: DetectedSource;
      metadata: SourceMetadata;
      transcript: {
        status: TranscriptStatus;
        text: string | null;
        /** Human-readable explanation, always set when text is null. */
        message: string;
      };
    }
  | { ok: false; error: ApiErrorBody };

/* ── Understanding ────────────────────────────────────────── */

export type ContentAnalysis = {
  mainTopic: string;
  summary: string;
  keyTakeaways: string[];
  insights: string[];
  quotes: string[];
  hooks: string[];
  targetAudience: string;
  tone: string;
  sentiment: "positive" | "neutral" | "negative" | "mixed";
};

/* ── Generation ───────────────────────────────────────────── */

export type GenerationSettings = {
  platform: PlatformChoice;
  style: WritingStyle;
  objective: PostObjective;
  length: ContentLength;
  emoji: EmojiPreference;
  cta: CtaPreference;
  includeHashtags: boolean;
  xFormat: "single" | "thread";
  variations: number;
  /** "mine" = write in first person; "other" = commentary crediting the creator. */
  ownership?: "mine" | "other";
};

export type LinkedInVariant = {
  id: string;
  angle: string;
  hook: string;
  body: string;
  hashtags: string[];
};

export type XVariant = {
  id: string;
  angle: string;
  /** One element for a single post, several for a thread. */
  posts: string[];
};

export type VisualSuggestion = {
  type: "quote-card" | "infographic" | "editorial" | "conceptual" | "data";
  headline: string;
  supportingText: string;
  rationale: string;
};

export type GenerationResult = {
  linkedin: LinkedInVariant[];
  x: XVariant[];
  visual: VisualSuggestion | null;
};

/* ── Brand DNA ────────────────────────────────────────────── */

export type BrandSampleSource = "paste" | "upload" | "url" | "linkedin" | "approved";

export type BrandSample = {
  id: string;
  text: string;
  source: BrandSampleSource;
  /** e.g. file name, URL, or "Approved from studio" */
  sourceLabel: string | null;
  addedAt: string;
};

/** A labelled position on a spectrum, 0 = left label, 100 = right label. */
export type ToneSpectrum = { left: string; right: string; value: number };

export type BrandDNA = {
  /** 2–3 sentence description of how this person writes. */
  summary: string;
  /** Short archetype name, e.g. "The Candid Operator". */
  personality: string;
  personalityTraits: string[];
  toneTags: string[];
  tone: ToneSpectrum[];
  sentenceStyle: { averageWords: number; description: string };
  paragraphStyle: string;
  hookPatterns: string[];
  storytelling: string;
  personalExperience: "rare" | "occasional" | "frequent";
  emojiUsage: "none" | "minimal" | "moderate" | "heavy";
  formatting: string[];
  ctaPatterns: string[];
  hashtagPreference: string;
  /** 0 = very casual, 100 = very formal */
  professionalism: number;
  vocabulary: { favors: string[]; avoids: string[]; signaturePhrases: string[] };
  exampleSentences: string[];
  dos: string[];
  donts: string[];
};

export type BrandProfile = {
  id: string;
  /** "Personal brand" by default; agencies create one per client. */
  name: string;
  createdAt: string;
  updatedAt: string;
  samples: BrandSample[];
  dna: BrandDNA | null;
  dnaVersion: number;
  dnaUpdatedAt: string | null;
  /** Number of samples the current DNA was built from. */
  samplesAtAnalysis: number;
  /** Free-form guidance the user wrote ("never say 'hustle'"). Always respected. */
  notes: string;
  linkedin: { name: string; picture: string | null; connectedAt: string } | null;
};

/** Thumbs up/down on a generated variant — feeds Brand DNA refinement. */
export type GenerationFeedback = {
  id: string;
  profileId: string | null;
  creationId: string | null;
  variantId: string;
  platform: TargetPlatform;
  rating: "up" | "down";
  reason: string | null;
  excerpt: string;
  createdAt: string;
};

/* ── Performance tracking ─────────────────────────────────── */

export type HookCategory =
  | "curiosity"
  | "contrarian"
  | "personal"
  | "question"
  | "number"
  | "story"
  | "other";

export type ContentFormat =
  | "short"
  | "long-story"
  | "bullets"
  | "educational"
  | "personal-story"
  | "thread"
  | "image";

export type PostMetrics = {
  impressions: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  clicks: number | null;
};

export type PublishedPost = {
  id: string;
  profileId: string | null;
  creationId: string | null;
  variantId: string | null;
  platform: TargetPlatform;
  content: string;
  hook: string;
  topic: string;
  format: ContentFormat;
  hookCategory: HookCategory;
  style: WritingStyle | "unknown";
  hasImage: boolean;
  /** ISO date-time the post went live */
  publishedAt: string;
  sourceUrl: string | null;
  settings: GenerationSettings | null;
  metrics: PostMetrics;
  metricsSource: "manual" | "linkedin-api" | "x-api";
  metricsUpdatedAt: string | null;
  createdAt: string;
};

/**
 * Compact, evidence-backed summary of what has worked for this user.
 * Built client-side from PublishedPost records (see lib/intelligence.ts)
 * and passed to generation only when the user opts in.
 */
export type PerformanceContext = {
  /** Number of posts with usable metrics the context was derived from. */
  sampleSize: number;
  bestHookCategories: string[];
  bestStyles: string[];
  bestFormats: string[];
  bestTopics: string[];
  /** Hooks of the user's top posts (for pattern, not for copying). */
  topHooks: string[];
  /** Plain-language observations with their sample sizes, e.g. "Posts under 900 chars: 5.2% avg ER (n=6) vs 3.1% (n=5)". */
  observations: string[];
};

/* ── Persistence ──────────────────────────────────────────── */

export type SavedCreation = {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  sourceUrl: string | null;
  sourcePlatform: SourcePlatform;
  thumbnailUrl: string | null;
  transcript: string;
  analysis: ContentAnalysis | null;
  settings: GenerationSettings;
  result: GenerationResult;
  tags: string[];
  /** Brand profile used for this generation, if "My Brand Voice" was on. */
  profileId: string | null;
  /** Whether performance insights were injected into the prompt. */
  usedPerformance: boolean;
  /** true when the result is the bundled sample, never real AI output */
  isSample?: boolean;
};

/* ── API errors ───────────────────────────────────────────── */

export type ApiErrorCode =
  | "invalid_url"
  | "unsupported_platform"
  | "not_found"
  | "private_or_restricted"
  | "not_configured"
  | "upstream_error"
  | "rate_limited"
  | "invalid_request"
  | "refused"
  | "unauthorized"
  | "forbidden"
  | "conflict";

export type ApiErrorBody = { code: ApiErrorCode; message: string };
