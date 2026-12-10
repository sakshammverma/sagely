import type { BrandDNA, BrandProfile, GenerationFeedback } from "./types";

/**
 * The slice of a brand profile that is sent to the AI on each generation.
 * Kept small on purpose: the DNA (already distilled), the user's explicit
 * notes, a few short sample excerpts for rhythm, and recent feedback.
 */
export type BrandContext = {
  profileName: string;
  dna: BrandDNA;
  notes: string;
  sampleExcerpts: string[];
  liked: string[];
  disliked: string[];
};

export function buildBrandContext(
  profile: BrandProfile | null,
  feedback: GenerationFeedback[] = [],
): BrandContext | null {
  if (!profile?.dna) return null;
  const mine = feedback.filter((f) => f.profileId === profile.id);
  return {
    profileName: profile.name,
    dna: profile.dna,
    notes: profile.notes.trim(),
    // Newest samples first; short excerpts are enough to convey cadence.
    sampleExcerpts: profile.samples.slice(0, 4).map((s) => s.text.slice(0, 600)),
    liked: mine.filter((f) => f.rating === "up").slice(0, 4).map((f) => f.excerpt.slice(0, 280)),
    disliked: mine
      .filter((f) => f.rating === "down")
      .slice(0, 4)
      .map((f) => (f.reason ? `${f.excerpt.slice(0, 200)} — reason: ${f.reason}` : f.excerpt.slice(0, 240))),
  };
}
