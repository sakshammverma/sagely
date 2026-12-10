import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ApiError } from "../http";
import { normalize, paragraphsFromHtml, groupParagraphs, samplesFromCsv, splitIntoPosts } from "./text";

export type ImportedSample = { text: string; sourceLabel: string };
export type ImportResult = { samples: ImportedSample[]; note?: string };

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 8000;
const USER_AGENT = "SagelyBot/1.0 (+writing-sample import)";

/* ── Files ────────────────────────────────────────────────── */

type FileKind = "txt" | "csv" | "pdf" | "docx";

function kindOf(file: File): FileKind | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type === "text/plain") return "txt";
  if (name.endsWith(".csv") || file.type === "text/csv") return "csv";
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (name.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    return "docx";
  return null;
}

export async function importFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_FILE_BYTES) throw new ApiError("invalid_request", "That file is larger than 5 MB. Split it up and try again.");
  if (file.size === 0) throw new ApiError("invalid_request", "That file is empty.");

  const kind = kindOf(file);
  if (!kind) {
    if (file.name.toLowerCase().endsWith(".doc"))
      throw new ApiError("invalid_request", "Legacy .doc files aren’t supported. Save it as .docx or PDF and try again.");
    throw new ApiError("invalid_request", "Unsupported file type. Upload a TXT, CSV, PDF or DOCX file.");
  }

  const label = file.name;
  const buf = Buffer.from(await file.arrayBuffer());

  if (kind === "csv") {
    const { samples, column } = samplesFromCsv(buf.toString("utf8"));
    if (!samples.length) throw new ApiError("invalid_request", "We couldn’t find any posts in that CSV. Make sure it has a column of post text.");
    return {
      samples: samples.map((text) => ({ text, sourceLabel: label })),
      note: column ? `Read posts from the “${column}” column.` : undefined,
    };
  }

  let text = "";
  if (kind === "txt") text = buf.toString("utf8");
  if (kind === "docx") {
    try {
      const mammoth = (await import("mammoth")).default;
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } catch {
      throw new ApiError("invalid_request", "We couldn’t read that DOCX file. Is it password-protected or corrupted?");
    }
  }
  if (kind === "pdf") {
    try {
      const { extractText } = await import("unpdf");
      text = (await extractText(new Uint8Array(buf), { mergePages: true })).text;
    } catch {
      throw new ApiError("invalid_request", "We couldn’t read that PDF. Scanned or password-protected PDFs aren’t supported.");
    }
    if (!text.trim()) {
      throw new ApiError("invalid_request", "That PDF has no selectable text (it may be a scan). Paste the posts instead.");
    }
  }

  const posts = splitIntoPosts(text);
  if (!posts.length) throw new ApiError("invalid_request", "We couldn’t find any posts in that file.");
  return {
    samples: posts.map((t) => ({ text: t, sourceLabel: label })),
    note:
      posts.length === 1
        ? "Tip: separate posts with a line containing --- so each one is analysed individually."
        : undefined,
  };
}

/* ── URL (SSRF-guarded, robots-aware) ─────────────────────── */

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIP(ip: string): boolean {
  if (isIP(ip) === 4) return isPrivateIPv4(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  return /^(fc|fd|fe[89ab])/.test(v6);
}

async function assertPublicUrl(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError("invalid_url", "Only http(s) links can be imported.");
  }
  if (url.username || url.password) throw new ApiError("invalid_url", "Links with credentials aren’t allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new ApiError("private_or_restricted", "That address isn’t publicly accessible.");
  }
  if (url.port && !["80", "443", ""].includes(url.port)) {
    throw new ApiError("private_or_restricted", "Only standard web ports can be imported.");
  }
  let addrs: { address: string }[];
  try {
    addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new ApiError("not_found", "We couldn’t find that website. Check the address and try again.");
  }
  if (!addrs.length || addrs.some((a) => isPrivateIP(a.address))) {
    throw new ApiError("private_or_restricted", "That address isn’t publicly accessible.");
  }
}

/** Fetch with timeout, manual redirect following (each hop re-validated) and a byte cap. */
async function safeFetch(start: URL, maxBytes: number, accept: string): Promise<{ res: Response; body: string; finalUrl: URL }> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicUrl(url);
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT, accept },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    const reader = res.body?.getReader();
    let received = 0;
    const chunks: Uint8Array[] = [];
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > maxBytes) {
          await reader.cancel();
          throw new ApiError("invalid_request", "That page is too large to import.");
        }
        chunks.push(value);
      }
    }
    return { res, body: Buffer.concat(chunks).toString("utf8"), finalUrl: url };
  }
  throw new ApiError("upstream_error", "That link redirects too many times.");
}

function robotsPattern(rule: string): RegExp {
  const esc = rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${esc.endsWith("\\$") ? esc.slice(0, -2) + "$" : esc}`);
}

/** Minimal robots.txt evaluation (longest match wins, Allow beats Disallow on ties). */
export function robotsAllows(robots: string, path: string, agent = "sagelybot"): boolean {
  type Group = { agents: string[]; rules: { allow: boolean; path: string }[] };
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;

  for (const line of robots.split(/\r?\n/)) {
    const clean = line.replace(/#.*$/, "").trim();
    const m = clean.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && current) {
      lastWasAgent = false;
      if (value) current.rules.push({ allow: key === "allow", path: value });
    } else {
      lastWasAgent = false;
    }
  }

  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  const applicable = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  let best: { allow: boolean; len: number } | null = null;
  for (const rule of applicable.flatMap((g) => g.rules)) {
    if (robotsPattern(rule.path).test(path)) {
      const len = rule.path.length;
      if (!best || len > best.len || (len === best.len && rule.allow)) best = { allow: rule.allow, len };
    }
  }
  return best ? best.allow : true;
}

export async function importUrl(raw: string): Promise<ImportResult> {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    throw new ApiError("invalid_url", "That doesn’t look like a valid link.");
  }

  const host = url.hostname.replace(/^www\./, "");
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
    throw new ApiError(
      "unsupported_platform",
      "LinkedIn doesn’t permit importing posts from profile pages. Download your LinkedIn data archive and upload Shares.csv instead.",
    );
  }
  if (["x.com", "twitter.com", "instagram.com", "facebook.com"].some((d) => host === d || host.endsWith(`.${d}`))) {
    throw new ApiError("unsupported_platform", "Social profile pages can’t be imported. Paste your posts or upload an export instead.");
  }

  // robots.txt — respect it before touching the page.
  try {
    const robotsUrl = new URL("/robots.txt", url);
    const { res, body } = await safeFetch(robotsUrl, 512 * 1024, "text/plain");
    if (res.ok && !robotsAllows(body, url.pathname + url.search)) {
      throw new ApiError("private_or_restricted", "This site’s robots.txt doesn’t allow automated reading of that page. Paste the text instead.");
    }
  } catch (err) {
    if (err instanceof ApiError && err.code !== "upstream_error" && err.code !== "invalid_request") throw err;
    // No robots.txt / unreachable robots: proceed (standard crawler behaviour).
  }

  let fetched: Awaited<ReturnType<typeof safeFetch>>;
  try {
    fetched = await safeFetch(url, MAX_HTML_BYTES, "text/html,application/xhtml+xml");
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError("upstream_error", "We couldn’t load that page. It may be offline or blocking automated access.");
  }
  const { res, body, finalUrl } = fetched;

  if (res.status === 401 || res.status === 403) {
    throw new ApiError("private_or_restricted", "That page requires a login or blocks automated access.");
  }
  if (res.status === 404) throw new ApiError("not_found", "That page doesn’t exist (404).");
  if (!res.ok) throw new ApiError("upstream_error", `The site responded with an error (${res.status}).`);
  const type = res.headers.get("content-type") ?? "";
  if (!/text\/html|application\/xhtml/i.test(type)) {
    throw new ApiError("invalid_request", "That link isn’t a web page. Upload the file directly instead.");
  }

  const paragraphs = paragraphsFromHtml(body);
  const samples = groupParagraphs(paragraphs.map((p) => normalize(p)));
  if (!samples.length) {
    throw new ApiError(
      "not_found",
      "We couldn’t find readable writing on that page. It may load content with JavaScript — try a specific article URL or paste the text.",
    );
  }
  const label = finalUrl.hostname.replace(/^www\./, "") + (finalUrl.pathname !== "/" ? finalUrl.pathname : "");
  return {
    samples: samples.map((text) => ({ text, sourceLabel: label })),
    note: `Found ${paragraphs.length} paragraph${paragraphs.length === 1 ? "" : "s"} and grouped them into ${samples.length} sample${samples.length === 1 ? "" : "s"}. Review them before adding — remove anything you didn’t write.`,
  };
}
