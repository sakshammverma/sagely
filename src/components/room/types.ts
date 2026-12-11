/** Wire types for The Room, messages and notifications (shared by server + client; types only). */
import type { FeedCategoryKey } from "@/lib/feed-categories";
import type { ReelDTO } from "@/lib/social-types";

export type ConnectionType = "friendship" | "dating" | "collaboration";
export type Gender = "woman" | "man" | "nonbinary";

export const CONNECTION_TYPES: { value: ConnectionType; label: string; hint: string }[] = [
  { value: "friendship", label: "Friendship", hint: "New people to swap saves and ideas with" },
  { value: "dating", label: "Dating", hint: "Romantic connections — only shown to others who also chose dating" },
  { value: "collaboration", label: "Collaboration", hint: "Creative or professional projects" },
];

export const GENDERS: { value: Gender; label: string }[] = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "nonbinary", label: "Non-binary" },
];

export type AgeMode = "provider" | "dev_attestation" | "unavailable";

export type RoomStatus = "needs_consent" | "needs_verification" | "failed" | "needs_profile" | "ready";

export type OwnRoomProfile = {
  displayName: string;
  photoMediaId: string | null;
  photoUrl: string | null;
  birthDate: string;
  age: number;
  ageVerification: "none" | "pending" | "verified" | "failed";
  verificationMethod: string | null;
  intro: string;
  interests: FeedCategoryKey[];
  hobbies: string[];
  connectionTypes: ConnectionType[];
  gender: Gender | null;
  interestedIn: Gender[];
  city: string | null;
  favoriteBookmarkIds: string[];
  active: boolean;
};

export type RoomState = {
  mode: AgeMode;
  status: RoomStatus;
  profile: OwnRoomProfile | null;
  /** The user's own public saves, for picking Room favorites. */
  publicSaves: ReelDTO[];
  /** Fallback display name for the onboarding form. */
  suggestedName: string;
};

export type Compatibility = { score: number; reasons: string[] };

export type RoomCard = {
  userId: string;
  displayName: string;
  age: number;
  city: string | null;
  photoUrl: string | null;
  intro: string;
  interests: FeedCategoryKey[];
  hobbies: string[];
  /** Connection types you have in common (dating only when mutually compatible). */
  sharedConnectionTypes: ConnectionType[];
  favorites: ReelDTO[];
  compatibility: Compatibility;
};

export type RequestItem = { card: RoomCard; note: string | null; createdAt: string };
export type SentRequest = {
  userId: string;
  displayName: string;
  photoUrl: string | null;
  note: string | null;
  createdAt: string;
};

export type MatchSummary = {
  matchId: string;
  conversationId: string;
  userId: string;
  displayName: string;
  photoUrl: string | null;
  compatibility: number | null;
  matchedAt: string;
  lastMessage: { body: string; fromMe: boolean; createdAt: string; hasAttachment: boolean } | null;
  unread: number;
};

export type AttachmentView =
  | { type: "reel"; available: true; reel: ReelDTO }
  | {
      type: "collection";
      available: true;
      name: string;
      description: string;
      itemCount: number;
      href: string;
      coverUrl: string | null;
      ownerName: string;
    }
  | { type: "reel" | "collection"; available: false };

export type ChatMessage = {
  id: string;
  fromMe: boolean;
  body: string;
  attachment: AttachmentView | null;
  createdAt: string;
  readAt: string | null;
};

export type ConversationView = {
  id: string;
  matchId: string;
  other: { userId: string; displayName: string; photoUrl: string | null; age: number; city: string | null };
  compatibility: Compatibility;
  starters: string[];
  open: boolean;
};

export type Shareables = {
  collections: { id: string; name: string; itemCount: number }[];
  reels: ReelDTO[];
};

export type NotificationItem = {
  id: string;
  kind: "follow" | "room_like" | "room_match" | "room_message" | "report_update";
  text: string;
  href: string | null;
  actor: { name: string; avatarUrl: string | null } | null;
  createdAt: string;
  read: boolean;
};

export type AdminReport = {
  id: string;
  status: "open" | "dismissed" | "actioned";
  targetType: string;
  targetId: string | null;
  reason: string;
  details: string;
  createdAt: string;
  /** id is null when the account has since been deleted (the report is kept as evidence). */
  reporter: { id: string | null; username: string | null; email: string };
  target: { id: string | null; username: string | null; displayName: string | null; email: string; suspended: boolean };
  context: string | null;
};
