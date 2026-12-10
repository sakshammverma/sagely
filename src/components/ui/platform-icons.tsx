import type { SVGProps } from "react";
import { cn } from "@/lib/utils";
import type { SourcePlatform, TargetPlatform } from "@/lib/types";

type P = SVGProps<SVGSVGElement>;

export function LinkedInIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.8v1.6h.06c.53-.95 1.83-1.95 3.76-1.95 4.02 0 4.76 2.5 4.76 5.75v5.6h-4v-4.96c0-1.18-.02-2.7-1.7-2.7-1.7 0-1.96 1.28-1.96 2.6v5.06h-4v-11Z" />
    </svg>
  );
}

export function XIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M17.53 3h3.07l-6.7 7.66L21.8 21h-6.17l-4.83-6.32L5.27 21H2.2l7.17-8.2L1.8 3h6.33l4.37 5.78L17.53 3Zm-1.08 16.2h1.7L7.06 4.72H5.24L16.45 19.2Z" />
    </svg>
  );
}

export function YouTubeIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.27 5 12 5 12 5s-6.27 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.73 19 12 19 12 19s6.27 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z" />
    </svg>
  );
}

export function InstagramIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TikTokIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M16.6 3c.3 2.2 1.6 3.7 3.9 3.9v3.1a7 7 0 0 1-3.9-1.2v6.1A5.9 5.9 0 1 1 10.7 9v3.2a2.8 2.8 0 1 0 2.8 2.8V3h3.1Z" />
    </svg>
  );
}

export function SagelyMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#355b45" />
      <path
        d="M16 7.5c-4.6 3-6.6 6.8-6 11.4.4 2.9 2.6 5 5.4 5.6V16.8c0-2.3 1-4.6 3-6.4-1.3 2.2-1.8 4.3-1.6 6.6l.3 7.5c3.6-.6 6-3.6 6-7.4 0-3.9-2.4-7.3-7.1-9.6Z"
        fill="#dce6d8"
      />
    </svg>
  );
}

const SOURCE_META: Record<SourcePlatform, { label: string; Icon: (p: P) => React.JSX.Element; color: string }> = {
  youtube: { label: "YouTube", Icon: YouTubeIcon, color: "text-youtube" },
  instagram: { label: "Instagram", Icon: InstagramIcon, color: "text-instagram" },
  tiktok: { label: "TikTok", Icon: TikTokIcon, color: "text-ink" },
  unknown: { label: "Link", Icon: (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden {...p}><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" /><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></svg>, color: "text-muted" },
};

export function SourceIcon({ platform, className }: { platform: SourcePlatform; className?: string }) {
  const m = SOURCE_META[platform];
  return <m.Icon className={cn("size-4", m.color, className)} />;
}

export function sourceLabel(platform: SourcePlatform) {
  return SOURCE_META[platform].label;
}

export function TargetIcon({ platform, className }: { platform: TargetPlatform; className?: string }) {
  return platform === "linkedin" ? (
    <LinkedInIcon className={cn("size-4 text-linkedin", className)} />
  ) : (
    <XIcon className={cn("size-4 text-x", className)} />
  );
}
