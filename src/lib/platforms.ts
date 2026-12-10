import type { DetectedSource } from "./types";

/**
 * Detects the social platform behind a URL. Pure + isomorphic so the UI can
 * give instant feedback while typing and the server can re-validate.
 */
export function detectSource(raw: string): DetectedSource | null {
  const input = raw.trim();
  if (!input) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }
  if (!/\./.test(url.hostname)) return null;

  const host = url.hostname.replace(/^(www|m|mobile)\./, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  // YouTube
  if (host === "youtu.be") {
    const id = parts[0] ?? null;
    return yt(id, "video");
  }
  if (host === "youtube.com" || host === "music.youtube.com") {
    if (parts[0] === "shorts") return yt(parts[1] ?? null, "short");
    if (parts[0] === "live" || parts[0] === "embed") return yt(parts[1] ?? null, "video");
    if (parts[0] === "watch") return yt(url.searchParams.get("v"), "video");
    return { platform: "youtube", kind: "unknown", id: null, normalizedUrl: url.toString(), supported: false };
  }

  // Instagram
  if (host === "instagram.com" || host === "instagr.am") {
    const [section, code] = parts;
    if ((section === "reel" || section === "reels" || section === "p" || section === "tv") && code) {
      const kind = section === "p" ? "post" : "reel";
      return {
        platform: "instagram",
        kind,
        id: code,
        normalizedUrl: `https://www.instagram.com/${section === "reels" ? "reel" : section}/${code}/`,
        supported: true,
      };
    }
    return { platform: "instagram", kind: "unknown", id: null, normalizedUrl: url.toString(), supported: false };
  }

  // TikTok — recognised so we can explain it's not supported yet.
  if (host.endsWith("tiktok.com")) {
    return { platform: "tiktok", kind: "video", id: null, normalizedUrl: url.toString(), supported: false };
  }

  return { platform: "unknown", kind: "unknown", id: null, normalizedUrl: url.toString(), supported: false };
}

function yt(id: string | null, kind: "video" | "short"): DetectedSource {
  const valid = !!id && /^[A-Za-z0-9_-]{11}$/.test(id);
  return {
    platform: "youtube",
    kind,
    id: valid ? id : null,
    normalizedUrl: valid ? `https://www.youtube.com/watch?v=${id}` : "",
    supported: valid,
  };
}

export function describeSource(s: DetectedSource): string {
  if (s.platform === "youtube") return s.kind === "short" ? "YouTube Short" : "YouTube video";
  if (s.platform === "instagram") return s.kind === "post" ? "Instagram post" : "Instagram Reel";
  if (s.platform === "tiktok") return "TikTok video";
  return "Link";
}
