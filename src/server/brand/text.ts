import "server-only";

/** Text → candidate writing samples. Pure helpers shared by every importer. */

export const MAX_SAMPLES = 100;
export const MAX_SAMPLE_CHARS = 5000;
const MIN_SAMPLE_CHARS = 40;
const GROUP_TARGET = 320;
const GROUP_MAX = 1600;

export function normalize(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

function finalize(chunks: string[]): string[] {
  return chunks
    .map((c) => c.trim())
    .filter((c) => c.length >= MIN_SAMPLE_CHARS)
    .map((c) => (c.length > MAX_SAMPLE_CHARS ? c.slice(0, MAX_SAMPLE_CHARS) : c))
    .slice(0, MAX_SAMPLES);
}

/** Groups consecutive paragraphs into post-sized chunks. */
export function groupParagraphs(paragraphs: string[]): string[] {
  const out: string[] = [];
  let buf = "";
  for (const p of paragraphs.map((x) => x.trim()).filter(Boolean)) {
    if (buf && buf.length + p.length + 2 > GROUP_MAX) {
      out.push(buf);
      buf = "";
    }
    buf = buf ? `${buf}\n\n${p}` : p;
    if (buf.length >= GROUP_TARGET) {
      out.push(buf);
      buf = "";
    }
  }
  if (buf) {
    // Merge a short tail into the previous chunk rather than dropping it.
    if (buf.length < MIN_SAMPLE_CHARS * 3 && out.length) out[out.length - 1] += `\n\n${buf}`;
    else out.push(buf);
  }
  return finalize(out);
}

/**
 * Splits a document into posts:
 * 1. explicit separator lines (---, ***, ===)
 * 2. two or more blank lines between posts
 * 3. fallback: paragraphs grouped into post-sized chunks
 */
export function splitIntoPosts(raw: string): string[] {
  const text = normalize(raw);
  if (!text) return [];

  if (/^\s*(-{3,}|\*{3,}|={3,})\s*$/m.test(text)) {
    return finalize(text.split(/^\s*(?:-{3,}|\*{3,}|={3,})\s*$/m));
  }
  const byGap = text.split(/\n\s*\n\s*\n+/);
  if (byGap.length >= 2) return finalize(byGap);

  return groupParagraphs(text.split(/\n\s*\n/));
}

/* ── CSV ──────────────────────────────────────────────────── */

/** RFC-4180-ish CSV parser: quoted fields, escaped quotes, newlines inside quotes. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  // Detect delimiter from the header line (comma, semicolon or tab).
  const firstLine = text.slice(0, text.indexOf("\n") === -1 ? text.length : text.indexOf("\n"));
  const counts = { ",": 0, ";": 0, "\t": 0 } as Record<string, number>;
  let q = false;
  for (const ch of firstLine) {
    if (ch === '"') q = !q;
    else if (!q && ch in counts) counts[ch]++;
  }
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[1] ?? 0) > 0
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
    : ",";

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const PREFERRED_COLUMNS = ["sharecommentary", "commentary", "post", "content", "text", "body"];

export function samplesFromCsv(input: string): { samples: string[]; column: string | null } {
  const rows = parseCsv(input);
  if (rows.length < 2) return { samples: [], column: null };
  const header = rows[0].map((h) => h.trim());
  const body = rows.slice(1);

  let col = -1;
  for (const name of PREFERRED_COLUMNS) {
    col = header.findIndex((h) => h.toLowerCase().replace(/[\s_-]/g, "") === name);
    if (col !== -1) break;
  }
  if (col === -1) {
    // Fall back to the column with the longest average text.
    let best = -1;
    header.forEach((_, i) => {
      const avg = body.reduce((a, r) => a + (r[i]?.length ?? 0), 0) / body.length;
      if (avg > best) {
        best = avg;
        col = i;
      }
    });
  }
  if (col === -1) return { samples: [], column: null };

  // LinkedIn exports sometimes wrap commentary in extra quotes.
  const texts = body.map((r) => normalize((r[col] ?? "").replace(/^"+|"+$/g, "")));
  return { samples: finalize(texts), column: header[col] || `column ${col + 1}` };
}

/* ── HTML ─────────────────────────────────────────────────── */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  mdash: "—",
  ndash: "–",
  hellip: "…",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

export function paragraphsFromHtml(html: string): string[] {
  let doc = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside|template|iframe)\b[\s\S]*?<\/\1>/gi, "");

  const articles = doc.match(/<article\b[\s\S]*?<\/article>/gi);
  if (articles?.length) doc = articles.join("\n");

  const paras = doc.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) ?? [];
  return paras
    .map((p) =>
      decodeEntities(
        p
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<[^>]+>/g, "")
          .replace(/[ \t]+/g, " "),
      ).trim(),
    )
    .filter((p) => p.length >= 25);
}
