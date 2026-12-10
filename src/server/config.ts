import "server-only";

/**
 * Server-side configuration. Secrets are read from environment variables
 * only and never leave the server — the client sees booleans via
 * GET /api/capabilities.
 */

export const AI_MODEL = process.env.SAGELY_AI_MODEL || "claude-opus-5-5";

export function isAIConfigured(): boolean {
  // The Anthropic SDK also resolves `ant auth login` profiles, but on a
  // deployed server an explicit key or auth token is the supported path.
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

/**
 * Transcript extraction is pluggable. No provider ships enabled: you must
 * plug in a service you are licensed to use (see src/server/extract/transcript.ts).
 */
export function transcriptProvider(): "http" | null {
  return process.env.TRANSCRIPT_PROVIDER_URL ? "http" : null;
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
  instagramMetadata: boolean;
  linkedin: boolean;
  x: boolean;
  imageGeneration: boolean;
};

export function getCapabilities(): Capabilities {
  return {
    ai: isAIConfigured(),
    transcripts: transcriptProvider() !== null,
    instagramMetadata: isInstagramOEmbedConfigured(),
    linkedin: isLinkedInConfigured(),
    x: isXConfigured(),
    imageGeneration: isImageGenConfigured(),
  };
}

export function appUrl(req: Request): string {
  return process.env.APP_URL || new URL(req.url).origin;
}
