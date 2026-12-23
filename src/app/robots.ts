import type { MetadataRoute } from "next";

const base = process.env.APP_URL || "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api/", "/c/", "/sign-in", "/forgot-password", "/reset-password", "/offline"] },
    sitemap: new URL("/sitemap.xml", base).toString(),
  };
}
