import {
  BookmarkCheck,
  CalendarDays,
  CalendarHeart,
  Compass,
  Fingerprint,
  FolderHeart,
  Gauge,
  Library,
  LineChart,
  MessageCircle,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ROOM_ENABLED } from "@/lib/flags";

export type TourChapter = "Create" | "Curate" | "Connect" | "Workspace";

export type TourTone = "forest" | "wine" | "sage" | "slate";

export type TourStop = {
  id: string;
  chapter: TourChapter;
  icon: LucideIcon;
  tone: TourTone;
  title: string;
  description: string;
  /** "What you can do here" bullets */
  can: string[];
  /** Floating labels in the card's header art */
  chips: string[];
  /**
   * `data-tour` ids to spotlight. Every visible match is merged into one
   * highlight. `mobile` is tried when none of `targets` is on screen.
   */
  targets: string[];
  mobile?: string[];
  href?: string;
  cta?: string;
  tag?: string;
};

export const CHAPTERS: { id: TourChapter; blurb: string; icon: LucideIcon }[] = [
  { id: "Create", blurb: "Turn one video into posts that sound like you", icon: Sparkles },
  { id: "Curate", blurb: "Save, organise and share the reels you love", icon: FolderHeart },
  { id: "Connect", blurb: "Meet people and keep the conversation going", icon: Users },
];

const ROOM_STOP: TourStop = {
  id: "room",
  chapter: "Connect",
  icon: Users,
  tone: "wine",
  tag: "18+",
  title: "Meet people in The Room",
  description:
    "The Room is an opt-in space where verified adults meet people with similar interests. You use a separate profile, not your public one.",
  can: [
    "You only match when you both like each other",
    "See why you're compatible, based on interests you pick",
    "Block, report or delete your Room data at any time",
  ],
  chips: ["Verified adults", "Mutual likes", "Shared interests", "Safety"],
  targets: ["/app/room"],
  mobile: ["tab:/app/room"],
  href: "/app/room",
  cta: "Visit The Room",
};

export const TOUR_STOPS: TourStop[] = [
  {
    id: "create",
    chapter: "Create",
    icon: Sparkles,
    tone: "forest",
    title: "Repurpose any video",
    description:
      "Paste a YouTube video, a Short, an Instagram Reel or a TikTok link. Sagely reads the transcript and writes posts made for each platform.",
    can: [
      "Draft LinkedIn posts and X threads in one go",
      "Generate hooks and get an instant score for every draft",
      "Paste or upload a transcript (.srt, .vtt, .txt) when a link has none",
      "Design quote cards and download them as PNGs",
    ],
    chips: ["LinkedIn post", "X thread", "Hooks", "Content score", "Quote card"],
    targets: ["new-repurpose"],
    mobile: ["tab:create"],
    href: "/app/create",
    cta: "Open the studio",
  },
  {
    id: "brand-dna",
    chapter: "Create",
    icon: Fingerprint,
    tone: "wine",
    title: "Teach Sagely your voice",
    description:
      "Add a few posts you've written and Sagely builds your Brand DNA, a voice profile that makes every draft sound like you.",
    can: [
      "Import samples from TXT, PDF, DOCX, CSV or a public URL",
      "Use “Test my voice” to try a draft before you commit",
      "Edit tone rules and the phrases to use or avoid",
      "Rate drafts to keep sharpening the profile",
    ],
    chips: ["Tone", "Sentence rhythm", "Signature phrases", "Words to avoid"],
    targets: ["/app/brand-dna"],
    href: "/app/brand-dna",
    cta: "Set up Brand DNA",
  },
  {
    id: "library",
    chapter: "Create",
    icon: Library,
    tone: "sage",
    title: "Every draft, saved",
    description:
      "Each repurpose lands in your Post Library with every variation, its tags and the source video, ready to copy or reuse.",
    can: [
      "Search and filter by platform, tag or source",
      "Copy a post, or reopen it in the studio to keep editing",
      "Log a post as published to start tracking how it does",
    ],
    chips: ["All variations", "Tags", "Source video", "Copy"],
    targets: ["/app/library"],
    href: "/app/library",
    cta: "Open the library",
  },
  {
    id: "calendar",
    chapter: "Create",
    icon: CalendarDays,
    tone: "slate",
    title: "Plan your posting week",
    description:
      "Put drafts on a calendar so you always know what's going out and when. Sagely reminds you, and you publish.",
    can: [
      "Plan drafts for specific days and times",
      "Spot the gaps in your posting week at a glance",
      "Get a reminder when a post is due",
    ],
    chips: ["Mon", "Wed", "Fri", "Reminder"],
    targets: ["/app/calendar"],
    href: "/app/calendar",
    cta: "Open the calendar",
  },
  {
    id: "performance",
    chapter: "Create",
    icon: LineChart,
    tone: "forest",
    tag: "Pro",
    title: "Learn what works for you",
    description:
      "Log a post's numbers after it goes live. Sagely finds the hooks, topics and formats that work best for you, and uses them in future drafts.",
    can: [
      "Enter impressions, likes, comments and reposts for each post",
      "Insights appear once there's enough data, each with a confidence label",
      "Use your winning patterns in new drafts",
    ],
    chips: ["Hooks", "Topics", "Formats", "Confidence"],
    targets: ["/app/performance"],
    href: "/app/performance",
    cta: "See Performance",
  },
  {
    id: "feed",
    chapter: "Curate",
    icon: BookmarkCheck,
    tone: "wine",
    title: "Save the reels you love",
    description:
      "My Feed is your log of the videos worth remembering. Save a link, add a note and a category, and keep a daily streak going.",
    can: [
      "Save any Reel or YouTube link with a note",
      "Sort saves into categories you choose",
      "Keep a daily log and build your streak",
    ],
    chips: ["Saved", "Day streak", "Category", "Note"],
    targets: ["/app/feed"],
    mobile: ["tab:/app/feed"],
    href: "/app/feed",
    cta: "Open My Feed",
  },
  {
    id: "collections",
    chapter: "Curate",
    icon: FolderHeart,
    tone: "sage",
    title: "Group saves into collections",
    description:
      "Bundle saves into themed collections. Keep them private, share them by link, or show them on your public profile.",
    can: [
      "New collections start private",
      "Share with an unlisted link or make one public",
      "Copy anyone's public collection into your own",
    ],
    chips: ["Private", "Unlisted link", "Public", "Cover"],
    targets: ["/app/collections"],
    href: "/app/collections",
    cta: "Open collections",
  },
  {
    id: "recap",
    chapter: "Curate",
    icon: CalendarHeart,
    tone: "forest",
    title: "Your week on one card",
    description:
      "Each week Sagely turns your saves into a recap of your top categories, your streak and your highlights, ready to share.",
    can: [
      "Download 9:16 or 4:5 cards for Stories and posts",
      "Get a written summary of your week",
      "Share a public link to your recap",
    ],
    chips: ["9:16", "4:5", "Top categories", "Share link"],
    targets: ["/app/recap"],
    href: "/app/recap",
    cta: "See this week",
  },
  {
    id: "explore",
    chapter: "Curate",
    icon: Compass,
    tone: "slate",
    title: "See what others curate",
    description:
      "Browse public collections and profiles. Trending is based only on real views and saves.",
    can: [
      "Search people, collections and topics",
      "Follow creators whose taste you like",
      "Save a public collection to your own",
    ],
    chips: ["Trending", "People", "Collections", "Follow"],
    targets: ["/app/explore"],
    mobile: ["tab:/app/explore"],
    href: "/app/explore",
    cta: "Start exploring",
  },
  ...(ROOM_ENABLED ? [ROOM_STOP] : []),
  {
    id: "inbox",
    chapter: "Connect",
    icon: MessageCircle,
    tone: "sage",
    title: "Stay in the loop",
    ...(ROOM_ENABLED
      ? {
          description:
            "Chat with your matches and share saves or collections in a conversation. Follows, likes and matches all show up in Notifications.",
          can: [
            "Message your matches and share what you've saved",
            "Unread counts appear right here in the sidebar",
            "Catch up on follows, likes and matches",
          ],
          chips: ["Messages", "Share a save", "Matches", "Follows"],
          targets: ["/app/messages", "/app/notifications"],
          href: "/app/messages",
          cta: "Open messages",
        }
      : {
          description: "When someone follows you, it shows up in Notifications.",
          can: ["See who followed you", "Unread counts appear right here in the sidebar"],
          chips: ["Follows", "Unread counts"],
          targets: ["/app/notifications"],
          href: "/app/notifications",
          cta: "Open notifications",
        }),
  },
  {
    id: "settings",
    chapter: "Workspace",
    icon: Settings,
    tone: "slate",
    title: "Make it yours",
    description:
      "Connect LinkedIn, manage your profile and privacy, and install Sagely as an app on your phone or computer.",
    can: [
      "Sign in with LinkedIn to link your profile",
      "Manage privacy, blocked users and account deletion",
      "Install Sagely for one-tap access",
    ],
    chips: ["LinkedIn", "Privacy", "Profile", "Install app"],
    targets: ["/app/accounts", "/app/settings"],
    href: "/app/settings",
    cta: "Open settings",
  },
  {
    id: "plan",
    chapter: "Workspace",
    icon: Gauge,
    tone: "forest",
    title: "Keep an eye on your plan",
    description:
      "The meter shows how many repurposes you've used this month. Upgrade whenever you need more, along with Performance insights.",
    can: [
      "Usage resets on the 1st of every month",
      "The meter turns amber when you're close to the limit",
      "Compare plans with a single click",
    ],
    chips: ["Repurposes", "Monthly reset", "Pro"],
    targets: ["usage-meter"],
  },
];

export const TOUR_STORAGE_KEY = "sagely.tour.v1";
