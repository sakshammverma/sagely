import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const alt = `${BRAND.name}: ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (file: string) => readFile(path.join(process.cwd(), "src", "assets", "fonts", file));

/** Link preview for the home page and any page without its own image. */
export default async function OpengraphImage() {
  const [serif, italic, sans] = await Promise.all([
    font("InstrumentSerif-Regular.ttf"),
    font("InstrumentSerif-Italic.ttf"),
    font("Geist-500.woff"),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#22392B",
          color: "#FBFAF5",
          padding: "72px 80px",
          fontFamily: "Sans",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontFamily: "Serif", fontSize: 52 }}>
          <svg width="64" height="64" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="9" fill="#355b45" />
            <path
              d="M16 7.5c-4.6 3-6.6 6.8-6 11.4.4 2.9 2.6 5 5.4 5.6V16.8c0-2.3 1-4.6 3-6.4-1.3 2.2-1.8 4.3-1.6 6.6l.3 7.5c3.6-.6 6-3.6 6-7.4 0-3.9-2.4-7.3-7.1-9.6Z"
              fill="#dce6d8"
            />
          </svg>
          {BRAND.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: 104, lineHeight: 1.02 }}>
          <span>One video.</span>
          <span style={{ fontStyle: "italic", color: "#DCE6D8" }}>A week of posts.</span>
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#C9D6C7" }}>
          YouTube and Reels into LinkedIn posts and X threads, in your voice
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Sans", data: sans, weight: 500, style: "normal" },
        { name: "Serif", data: serif, weight: 400, style: "normal" },
        { name: "Serif", data: italic, weight: 400, style: "italic" },
      ],
    },
  );
}
