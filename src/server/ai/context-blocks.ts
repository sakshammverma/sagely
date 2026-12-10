import "server-only";
import type { BrandContext } from "@/lib/brand-context";
import type { PerformanceContext } from "@/lib/types";

/**
 * Renders personalisation context into prompt text. Shared by generation,
 * hook generation and "Test my voice" so every feature applies Brand DNA and
 * performance learnings the same way.
 */

const list = (items: string[]) => items.filter(Boolean).map((x) => `- ${x}`).join("\n");

export function brandVoiceBlock(b: BrandContext): string {
  const d = b.dna;
  return `<brand_voice profile="${b.profileName}">
Write as this person. Their Brand DNA was distilled from their own past writing.

Summary: ${d.summary}
Personality: ${d.personality} (${d.personalityTraits.join(", ")})
Tone: ${d.toneTags.join(", ")}; ${d.tone.map((t) => `${t.left}↔${t.right}: ${t.value}/100`).join("; ")}
Professionalism: ${d.professionalism}/100
Sentences: ~${d.sentenceStyle.averageWords} words on average. ${d.sentenceStyle.description}
Paragraphs: ${d.paragraphStyle}
Hook patterns they use:
${list(d.hookPatterns)}
Storytelling: ${d.storytelling}
Personal experience: used ${d.personalExperience}ly
Emoji usage: ${d.emojiUsage}
Formatting habits:
${list(d.formatting)}
CTA patterns:
${list(d.ctaPatterns)}
Hashtags: ${d.hashtagPreference}
Words/phrases they favour: ${d.vocabulary.favors.join(", ") || "—"}
Signature phrases (use sparingly, at most one): ${d.vocabulary.signaturePhrases.join(" | ") || "—"}
Words they avoid (never use): ${d.vocabulary.avoids.join(", ") || "—"}
Do:
${list(d.dos)}
Don't:
${list(d.donts)}
${b.notes ? `\nThe user's own instructions (always follow):\n${b.notes}\n` : ""}${
    b.sampleExcerpts.length
      ? `\nExcerpts of their real posts, for rhythm and cadence ONLY. Never reuse their sentences or claims:\n${b.sampleExcerpts
          .map((s, i) => `<excerpt n="${i + 1}">${s}</excerpt>`)
          .join("\n")}\n`
      : ""
  }${b.liked.length ? `\nGenerated lines they approved of:\n${list(b.liked)}\n` : ""}${
    b.disliked.length ? `\nGenerated lines they rejected (avoid this direction):\n${list(b.disliked)}\n` : ""
  }</brand_voice>
The voice should be recognisably theirs, but every claim, number and story must come from the source content, not from the excerpts. Never copy a past post verbatim.`;
}

export function performanceBlock(p: PerformanceContext): string {
  return `<performance_history posts_analyzed="${p.sampleSize}">
Patterns observed in this user's own published posts. They are correlations from a small sample, not rules. Lean towards them when they fit the source material; never force them, and never invent results.
${p.bestHookCategories.length ? `Hook types that performed best: ${p.bestHookCategories.join(", ")}` : ""}
${p.bestStyles.length ? `Writing styles that performed best: ${p.bestStyles.join(", ")}` : ""}
${p.bestFormats.length ? `Formats that performed best: ${p.bestFormats.join(", ")}` : ""}
${p.bestTopics.length ? `Topics their audience engaged with most: ${p.bestTopics.join(", ")}` : ""}
${p.observations.length ? `Observations:\n${list(p.observations)}` : ""}
${p.topHooks.length ? `Hooks from their top posts (study the pattern, do not reuse):\n${list(p.topHooks)}` : ""}
</performance_history>`;
}
