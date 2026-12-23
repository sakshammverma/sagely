import "server-only";
import { emailEnabled } from "./email";

/**
 * Server-side configuration. Secrets are read from environment variables
 * only and never leave the server — the client sees booleans via
 * GET /api/capabilities.
 */

/* ── AI text providers ──────────────────────────────────────────────
 * Free tiers first. Each provider (and each Gemini model, which has its own
 * free quota) is tried in order; when one is rate-limited or unavailable the
 * next one takes over. Claude is optional and paid, so it goes last.
 */

export type AIProviderId = "gemini" | "groq" | "compat" | "anthropic";

const list = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
/** Tried in order; every Gemini model has a separate free daily quota. */
export const GEMINI_MODELS = list(process.env.GEMINI_MODELS).length
  ? list(process.env.GEMINI_MODELS)
  : ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];

export const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
export const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
export const GROQ_TRANSCRIBE_MODEL = process.env.GROQ_TRANSCRIBE_MODEL || "whisper-large-v3-turbo";

/** Any OpenAI-compatible endpoint: Ollama (http://localhost:11434/v1), OpenRouter, LM Studio… */
export const COMPAT_BASE_URL = (process.env.OPENAI_COMPAT_BASE_URL || "").replace(/\/+$/, "");
export const COMPAT_API_KEY = process.env.OPENAI_COMPAT_API_KEY || "";
export const COMPAT_MODEL = process.env.OPENAI_COMPAT_MODEL || "";

export const AI_MODEL = process.env.SAGELY_AI_MODEL || "claude-opus-5-5";

function providerConfigured(id: AIProviderId): boolean {
  switch (id) {
    case "gemini":
      return Boolean(GEMINI_API_KEY);
    case "groq":
      return Boolean(GROQ_API_KEY);
    case "compat":
      return Boolean(COMPAT_BASE_URL && COMPAT_MODEL);
    case "anthropic":
      // The Anthropic SDK also resolves `ant auth login` profiles, but on a
      // deployed server an explicit key or auth token is the supported path.
      return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  }
}

const DEFAULT_ORDER: AIProviderId[] = ["gemini", "groq", "compat", "anthropic"];

/** Configured providers in the order they should be tried (override with AI_PROVIDERS). */
export function aiProviderOrder(): AIProviderId[] {
  const custom = list(process.env.AI_PROVIDERS).filter((p): p is AIProviderId =>
    (DEFAULT_ORDER as string[]).includes(p),
  );
  return (custom.length ? custom : DEFAULT_ORDER).filter(providerConfigured);
}

export function isAIConfigured(): boolean {
  return aiProviderOrder().length > 0;
}

/** Speech-to-text for uploaded audio/video (Groq Whisper, free tier). */
export function isAudioTranscriptionConfigured(): boolean {
  return Boolean(GROQ_API_KEY);
}

/**
 * Where transcripts come from: a service you plug in (any platform), or Gemini,
 * which reads public YouTube links itself (see src/server/extract/transcript.ts).
 */
export function transcriptProvider(): "http" | "gemini" | null {
  if (process.env.TRANSCRIPT_PROVIDER_URL) return "http";
  return GEMINI_API_KEY ? "gemini" : null;
}

export function isInstagramOEmbedConfigured(): boolean {
  return Boolean(process.env.META_OEMBED_ACCESS_TOKEN);
}

export function isLinkedInConfigured(): boolean {
  return Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);
}

export function isXConfigured(): boolean {
  return Boolean(process.env.X_CLIENT_ID && process.env.X_CLIENT_SECRET);
}

export function isImageGenConfigured(): boolean {
  return false; // No image provider integrated yet — see src/server/image/README.
}

export type Capabilities = {
  ai: boolean;
  transcripts: boolean;
  audioTranscription: boolean;
  instagramMetadata: boolean;
  linkedin: boolean;
  x: boolean;
  imageGeneration: boolean;
  /** Password reset and address verification emails can be sent. */
  email: boolean;
};

export function getCapabilities(): Capabilities {
  return {
    ai: isAIConfigured(),
    transcripts: transcriptProvider() !== null,
    audioTranscription: isAudioTranscriptionConfigured(),
    instagramMetadata: isInstagramOEmbedConfigured(),
    linkedin: isLinkedInConfigured(),
    x: isXConfigured(),
    imageGeneration: isImageGenConfigured(),
    email: emailEnabled(),
  };
}

export function appUrl(req: Request): string {
  return process.env.APP_URL || new URL(req.url).origin;
}
