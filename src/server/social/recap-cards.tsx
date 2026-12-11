import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { RecapTheme, RecapView } from "./recap";

/**
 * Shareable recap cards rendered with next/og (Satori → PNG).
 *   story = 1080×1920 (9:16), feed = 1080×1350 (4:5)
 * Input is an already privacy-filtered RecapView — this file never queries
 * bookmarks itself.
 */

export const CARD_NAMES = ["overview", "categories", "saves", "personality", "summary"] as const;
export type CardName = (typeof CARD_NAMES)[number];
export type CardFormat = "story" | "feed";

export const CARD_LABELS: Record<CardName, string> = {
  overview: "Overview",
  categories: "Categories",
  saves: "Standout saves",
  personality: "Feed personality",
  summary: "AI summary",
};

export function availableCards(v: Pick<RecapView, "categories" | "items" | "summary">): CardName[] {
  const out: CardName[] = ["overview"];
  if (v.categories.length) out.push("categories");
  if (v.items.length) out.push("saves");
  out.push("personality");
  if (v.summary) out.push("summary");
  return out;
}

const SIZE: Record<CardFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  feed: { width: 1080, height: 1350 },
};

type Palette = { bg: string; fg: string; muted: string; accent: string; panel: string; line: string; bar: string };
const PALETTES: Record<RecapTheme, Palette> = {
  forest: { bg: "#355B45", fg: "#F5F1E8", muted: "#C9D6C7", accent: "#DCE6D8", panel: "rgba(255,255,255,0.08)", line: "rgba(255,255,255,0.16)", bar: "#DCE6D8" },
  cream: { bg: "#F5F1E8", fg: "#242A25", muted: "#6F7169", accent: "#355B45", panel: "#FFFEFA", line: "#E3DDCE", bar: "#355B45" },
  sage: { bg: "#DCE6D8", fg: "#1F3A2B", muted: "#4D6153", accent: "#355B45", panel: "rgba(255,255,255,0.6)", line: "rgba(53,91,69,0.18)", bar: "#355B45" },
  ink: { bg: "#242A25", fg: "#F5F1E8", muted: "#A9ABA3", accent: "#A8C3A6", panel: "rgba(255,255,255,0.06)", line: "rgba(255,255,255,0.12)", bar: "#A8C3A6" },
};

/* ── Fonts (bundled, OFL — see src/assets/fonts) ──────────── */

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500; style: "normal" | "italic" };
let fontsPromise: Promise<Font[]> | null = null;
function loadFonts() {
  fontsPromise ??= (async () => {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    // Sans first: Satori uses the first font as the default for unstyled text.
    const files: [string, string, Font["weight"], Font["style"]][] = [
      ["Geist-400.woff", "Sans", 400, "normal"],
      ["Geist-500.woff", "Sans", 500, "normal"],
      ["InstrumentSerif-Regular.ttf", "Serif", 400, "normal"],
      ["InstrumentSerif-Italic.ttf", "Serif", 400, "italic"],
    ];
    const out: Font[] = [];
    for (const [file, name, weight, style] of files) {
      try {
        const buf = await readFile(path.join(dir, file));
        out.push({ name, weight, style, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer });
      } catch {
        // Missing font → Satori falls back to its default; cards still render.
      }
    }
    return out;
  })();
  return fontsPromise;
}

/* ── Images: only embed what we can actually fetch ────────── */

const THUMB_HOSTS = [/\.ytimg\.com$/, /\.cdninstagram\.com$/, /\.fbcdn\.net$/, /^img\.youtube\.com$/];

async function fetchThumb(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !THUMB_HOSTS.some((re) => re.test(u.hostname))) return null;
    const res = await fetch(u, { signal: AbortSignal.timeout(2500), redirect: "error" });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    const jpg = await sharp(buf).resize(320, 320, { fit: "cover" }).jpeg({ quality: 78 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

async function avatarData(mediaId: string | null) {
  if (!mediaId) return null;
  try {
    const db = await getDb();
    const row = await db.query.media.findFirst({ where: eq(schema.media.id, mediaId) });
    if (!row || row.kind !== "avatar") return null;
    const png = await sharp(Buffer.from(row.bytes)).resize(160, 160, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

/* ── Rendering ────────────────────────────────────────────── */

export function formatRange(start: string, end: string) {
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  const mo = (d: Date) => d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  const sameMonth = s.getUTCMonth() === e.getUTCMonth();
  return `${mo(s)} ${s.getUTCDate()} – ${sameMonth ? "" : `${mo(e)} `}${e.getUTCDate()}, ${e.getUTCFullYear()}`;
}

export async function renderCard(view: RecapView, card: CardName, format: CardFormat, headers: Record<string, string> = {}) {
  const p = PALETTES[view.theme];
  const { width, height } = SIZE[format];
  const story = format === "story";
  const [fonts, avatar, thumbs] = await Promise.all([
    loadFonts(),
    view.identity ? avatarData(view.identity.avatarMediaId) : Promise.resolve(null),
    card === "saves" ? Promise.all(view.items.slice(0, story ? 6 : 4).map((i) => fetchThumb(i.thumbnailUrl))) : Promise.resolve([]),
  ]);

  const body = (() => {
    switch (card) {
      case "overview":
        return <Overview v={view} p={p} story={story} />;
      case "categories":
        return <Categories v={view} p={p} story={story} />;
      case "saves":
        return <Saves v={view} p={p} story={story} thumbs={thumbs} />;
      case "personality":
        return <Personality v={view} p={p} story={story} />;
      case "summary":
        return <Summary v={view} p={p} story={story} />;
    }
  })();

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: p.bg, color: p.fg, padding: story ? "110px 84px" : "76px 80px", fontSize: 32, fontFamily: "Sans" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 26, letterSpacing: 4, color: p.muted }}>
          <div style={{ display: "flex" }}>YOUR WEEK IN REELS</div>
          <div style={{ display: "flex" }}>{formatRange(view.weekStart, view.weekEnd).toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginTop: story ? 90 : 56 }}>{body}</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `2px solid ${p.line}`, paddingTop: 34 }}>
          {view.identity ? (
            <div style={{ display: "flex", alignItems: "center" }}>
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} width={64} height={64} style={{ borderRadius: 999, marginRight: 20 }} alt="" />
              ) : (
                <div style={{ width: 64, height: 64, borderRadius: 999, background: p.accent, color: p.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, marginRight: 20 }}>
                  {(view.identity.displayName.charAt(0) || "?").toUpperCase()}
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: 30 }}>{truncate(view.identity.displayName, 40)}</div>
                <div style={{ display: "flex", fontSize: 24, color: p.muted }}>@{view.identity.username}</div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 26, color: p.muted }}>A week of saves</div>
          )}
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 44 }}>Sagely</div>
        </div>
      </div>
    ),
    { width, height, fonts: fonts.length ? fonts : undefined, headers },
  );
}

type P = { v: RecapView; p: Palette; story: boolean };

function Title({ children, p, story, sub }: { children: string; p: Palette; story: boolean; sub?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginBottom: story ? 70 : 44 }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 112 : 92, lineHeight: 1.02, letterSpacing: -2 }}>{children}</div>
      {sub ? <div style={{ display: "flex", fontSize: story ? 34 : 30, color: p.muted, marginTop: 18 }}>{sub}</div> : null}
    </div>
  );
}

function Stat({ label, value, p, story }: { label: string; value: string; p: Palette; story: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "48%", background: p.panel, border: `2px solid ${p.line}`, borderRadius: 32, padding: story ? "36px 36px" : "28px 32px", marginBottom: 28 }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 104 : 84, lineHeight: 1 }}>{value}</div>
      <div style={{ display: "flex", fontSize: 28, color: p.muted, marginTop: 10 }}>{label}</div>
    </div>
  );
}

function Overview({ v, p, story }: P) {
  const max = Math.max(1, ...v.days.map((d) => d.saves + d.logs));
  const barH = story ? 300 : 170;
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <Title p={p} story={story} sub={v.mostActiveDay ? `Most active on ${v.mostActiveDay.weekday}` : undefined}>
        {`${v.totals.items} ${v.totals.items === 1 ? "reel" : "reels"} caught your eye`}
      </Title>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between" }}>
        <Stat p={p} story={story} label={v.totals.saves === 1 ? "new save" : "new saves"} value={String(v.totals.saves)} />
        <Stat p={p} story={story} label="logged in your feed" value={String(v.totals.logs)} />
        <Stat p={p} story={story} label={`active ${v.totals.activeDays === 1 ? "day" : "days"} of 7`} value={String(v.totals.activeDays)} />
        <Stat p={p} story={story} label={`${v.streakAtEnd === 1 ? "day" : "days"} streak`} value={String(v.streakAtEnd)} />
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: story ? 50 : 16, height: barH + 50 }}>
        {v.days.map((d) => {
          const n = d.saves + d.logs;
          return (
            <div key={d.date} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 104 }}>
              <div style={{ display: "flex", width: 64, height: Math.max(8, Math.round((n / max) * barH)), borderRadius: 16, background: n ? p.bar : p.line }} />
              <div style={{ display: "flex", fontSize: 24, color: p.muted, marginTop: 14 }}>{d.weekday.slice(0, 3)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Categories({ v, p, story }: P) {
  const rows = v.categories.slice(0, story ? 7 : 5);
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <Title p={p} story={story} sub="Share of what you saved and logged">
        What caught your eye
      </Title>
      {rows.map((c) => (
        <div key={c.key ?? "none"} style={{ display: "flex", flexDirection: "column", marginBottom: story ? 44 : 30 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: story ? 38 : 34, marginBottom: 12 }}>
            <div style={{ display: "flex" }}>{c.short}</div>
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 52 : 46 }}>{`${c.pct}%`}</div>
          </div>
          <div style={{ display: "flex", width: "100%", height: 22, borderRadius: 999, background: p.line }}>
            <div style={{ display: "flex", width: `${Math.max(2, c.pct)}%`, height: 22, borderRadius: 999, background: c.key ? c.color : p.muted, border: `2px solid ${p.line}` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Saves({ v, p, story, thumbs }: P & { thumbs: (string | null)[] }) {
  const items = v.items.slice(0, story ? 6 : 4);
  const size = story ? 168 : 150;
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <Title p={p} story={story}>Standout saves</Title>
      {items.map((it, i) => (
        <div key={it.bookmarkId} style={{ display: "flex", alignItems: "center", marginBottom: story ? 34 : 26, background: p.panel, border: `2px solid ${p.line}`, borderRadius: 28, padding: 18 }}>
          {thumbs[i] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbs[i]!} width={size} height={size} style={{ borderRadius: 18, objectFit: "cover" }} alt="" />
          ) : (
            <div style={{ display: "flex", width: size, height: size, borderRadius: 18, background: p.line, alignItems: "center", justifyContent: "center", fontSize: 26, color: p.muted }}>
              {it.platform === "youtube" ? "YouTube" : "Instagram"}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 28, flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", fontSize: story ? 36 : 32, lineHeight: 1.2, maxHeight: story ? 88 : 78, overflow: "hidden" }}>
              {truncate(it.title ?? "Untitled save", 70)}
            </div>
            <div style={{ display: "flex", fontSize: 25, color: p.muted, marginTop: 10 }}>
              {`${it.creatorName ? `${truncate(it.creatorName, 32)} · ` : ""}${it.platform === "youtube" ? "YouTube" : "Instagram"}${it.logCount > 1 ? ` · logged ${it.logCount}×` : ""}`}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Personality({ v, p, story }: P) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
      <div style={{ display: "flex", fontSize: 30, letterSpacing: 4, color: p.muted }}>YOUR FEED PERSONALITY</div>
      <div style={{ display: "flex", fontFamily: "Serif", fontStyle: "italic", fontSize: story ? 150 : 124, lineHeight: 1, letterSpacing: -3, marginTop: 30 }}>
        {v.personality.title}
      </div>
      <div style={{ display: "flex", fontSize: story ? 40 : 36, lineHeight: 1.35, marginTop: 40, color: p.fg }}>{v.personality.line}</div>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 50 }}>
        {v.categories.slice(0, 3).map((c) => (
          <div key={c.key ?? "none"} style={{ display: "flex", alignItems: "center", fontSize: 30, padding: "14px 28px", borderRadius: 999, border: `2px solid ${p.line}`, background: p.panel, marginRight: 16, marginBottom: 16 }}>
            <div style={{ display: "flex", width: 18, height: 18, borderRadius: 999, background: c.key ? c.color : p.muted, marginRight: 14 }} />
            {`${c.short} ${c.pct}%`}
          </div>
        ))}
      </div>
      {v.topCreators.length ? (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 46 }}>
          <div style={{ display: "flex", fontSize: 26, letterSpacing: 3, color: p.muted }}>CREATORS YOU KEPT COMING BACK TO</div>
          {v.topCreators.map((c) => (
            <div key={`${c.platform}:${c.name}`} style={{ display: "flex", fontSize: 34, marginTop: 14 }}>
              {`${truncate(c.name, 40)} · ${c.platform === "youtube" ? "YouTube" : "Instagram"}`}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Summary({ v, p, story }: P) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: 200, lineHeight: 0.6, color: p.accent }}>“</div>
      <div style={{ display: "flex", fontFamily: "Serif", fontSize: story ? 66 : 56, lineHeight: 1.2, marginTop: 20 }}>{v.summary ?? ""}</div>
      <div style={{ display: "flex", fontSize: 24, color: p.muted, marginTop: 40 }}>AI-written from this week’s categories and saves</div>
    </div>
  );
}

/**
 * The bundled fonts cover Latin scripts only; drop glyphs they can't draw
 * (they'd render as empty boxes) and tidy what's left. Full titles still
 * appear on the web pages.
 */
function cardText(s: string) {
  const cleaned = s
    .replace(/[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\u20A0-\u20CF\u2100-\u214F]+/g, " ")
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || "Untitled save";
}

function truncate(s: string, n: number) {
  const t = cardText(s);
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}
