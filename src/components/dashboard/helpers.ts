import type { LinkedInVariant, SavedCreation, XVariant } from "@/lib/types";

export function linkedinText(v: LinkedInVariant): string {
  const tags = v.hashtags.length ? `\n\n${v.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}` : "";
  return `${v.hook}\n\n${v.body}${tags}`;
}

export function xText(v: XVariant): string {
  if (v.posts.length === 1) return v.posts[0];
  return v.posts.map((p, i) => `${i + 1}/${v.posts.length}\n${p}`).join("\n\n");
}

export function creationToMarkdown(c: SavedCreation): string {
  const lines: string[] = [`# ${c.title}`, ""];
  if (c.sourceUrl) lines.push(`Source: ${c.sourceUrl}`, "");
  lines.push(`Created: ${new Date(c.createdAt).toLocaleString()}`, "");
  if (c.analysis) {
    lines.push("## Content understanding", "", `**Topic:** ${c.analysis.mainTopic}`, "", c.analysis.summary, "");
    if (c.analysis.keyTakeaways.length) {
      lines.push("**Key takeaways**", "", ...c.analysis.keyTakeaways.map((t) => `- ${t}`), "");
    }
  }
  c.result.linkedin.forEach((v, i) => {
    lines.push(`## LinkedIn — variation ${i + 1} (${v.angle})`, "", linkedinText(v), "");
  });
  c.result.x.forEach((v, i) => {
    lines.push(`## X — variation ${i + 1} (${v.angle})`, "", xText(v), "");
  });
  if (c.result.visual) {
    lines.push("## Visual suggestion", "", `**${c.result.visual.headline}**`, "", c.result.visual.supportingText, "");
  }
  if (c.transcript) lines.push("## Transcript", "", c.transcript, "");
  return lines.join("\n");
}

export function downloadFile(filename: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "sagely-export"
  );
}

export function compactNumber(n: number): string {
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** Local datetime-local input value for a Date. */
export function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dayKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
