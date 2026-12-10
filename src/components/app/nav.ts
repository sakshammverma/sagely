import {
  CalendarDays,
  Fingerprint,
  Home,
  Library,
  LineChart,
  Link2,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown as a small tag in the sidebar */
  tag?: "Pro" | "Soon" | "New";
};

export const NAV_PRIMARY: NavItem[] = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/create", label: "Create Post", icon: Sparkles },
  { href: "/app/library", label: "Content Library", icon: Library },
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/app/performance", label: "Performance", icon: LineChart, tag: "Pro" },
];

export const NAV_SECONDARY: NavItem[] = [
  { href: "/app/brand-dna", label: "Brand DNA", icon: Fingerprint, tag: "New" },
  { href: "/app/accounts", label: "Connected Accounts", icon: Link2 },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}
