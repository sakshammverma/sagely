import {
  Bell,
  BookmarkCheck,
  CalendarDays,
  CalendarHeart,
  Compass,
  Fingerprint,
  FolderHeart,
  Home,
  Library,
  LineChart,
  Link2,
  MessageCircle,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ROOM_ENABLED } from "@/lib/flags";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown as a small tag in the sidebar */
  tag?: "Pro" | "Soon" | "New" | "18+";
  /** Live counter key from /api/me */
  badge?: "notifications" | "messages";
};

export type NavGroup = { id: "main" | "social" | "personal"; label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "main",
    label: "Main",
    items: [
      { href: "/app", label: "Dashboard", icon: Home },
      { href: "/app/create", label: "Create", icon: Sparkles },
      { href: "/app/feed", label: "My Feed", icon: BookmarkCheck, tag: "New" },
      { href: "/app/recap", label: "Weekly Recap", icon: CalendarHeart },
      { href: "/app/collections", label: "Collections", icon: FolderHeart },
      { href: "/app/explore", label: "Explore", icon: Compass },
      { href: "/app/library", label: "Post Library", icon: Library },
    ],
  },
  {
    id: "social",
    label: "Social",
    items: [
      // Messages are only between Room matches, so the two go together.
      ...(ROOM_ENABLED
        ? ([
            { href: "/app/room", label: "The Room", icon: Users, tag: "18+" },
            { href: "/app/messages", label: "Messages", icon: MessageCircle, badge: "messages" },
          ] satisfies NavItem[])
        : []),
      { href: "/app/notifications", label: "Notifications", icon: Bell, badge: "notifications" },
    ],
  },
  {
    id: "personal",
    label: "Personal",
    items: [
      { href: "/app/brand-dna", label: "Brand DNA", icon: Fingerprint },
      { href: "/app/performance", label: "Performance", icon: LineChart, tag: "Pro" },
      { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/app/accounts", label: "Connected Accounts", icon: Link2 },
      { href: "/app/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const ALL_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
const by = (href: string) => ALL_NAV.find((i) => i.href === href)!;

/** Mobile bottom bar: four tabs around a central Create button. */
export const MOBILE_TABS: NavItem[] = [by("/app"), by("/app/feed"), by("/app/explore"), by(ROOM_ENABLED ? "/app/room" : "/app/library")];

export function isActive(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}
