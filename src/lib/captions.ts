/**
 * Converts caption files (.srt / .vtt) or plain text into a clean transcript.
 * Auto-generated captions often repeat lines across cues; those are collapsed.
 */
export function captionsToText(raw: string): string {
  const text = raw.replace(/\r/g, "");
  const looksLikeCaptions = /^WEBVTT/m.test(text) || /\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->/.test(text);
  if (!looksLikeCaptions) return text.trim();

  const out: string[] = [];
  for (const line of text.split("\n")) {
    const l = line.trim();
    if (!l) continue;
    if (/^WEBVTT/.test(l) || /^(NOTE|STYLE|REGION)\b/.test(l)) continue;
    if (/^\d+$/.test(l)) continue; // SRT cue index
    if (/-->/.test(l)) continue; // timestamps
    const clean = l
      .replace(/<[^>]+>/g, "") // inline tags / karaoke timing
      .replace(/\{[^}]+\}/g, "")
      .replace(/^\s*-\s*/, "")
      .trim();
    if (!clean) continue;
    if (out[out.length - 1] === clean) continue;
    out.push(clean);
  }

  // Join cue fragments into flowing sentences.
  return out
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/([.!?])\s+/g, "$1\n")
    .trim();
}
