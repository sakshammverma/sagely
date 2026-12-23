import type { MetadataRoute } from "next";

const base = process.env.APP_URL || "http://localhost:3000";

/** Marketing pages only. Profiles are found through links, never listed in bulk. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/explore", "/sign-up", "/privacy", "/terms"].map((path) => ({ url: new URL(path, base).toString() }));
}
