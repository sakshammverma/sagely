import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: `${BRAND.name} — Content repurposing`,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f5f1e8",
    theme_color: "#f5f1e8",
    categories: ["productivity", "social", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "New repurpose", url: "/app/create", description: "Turn a video into posts" },
      { name: "Content library", url: "/app/library" },
      { name: "Brand DNA", url: "/app/brand-dna" },
    ],
  };
}
