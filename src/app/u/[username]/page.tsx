import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ProfileSkeleton, ProfileView } from "@/components/profile/profile-view";
import { PublicShell } from "@/components/public/public-shell";
import { getSessionUser } from "@/server/auth";
import {
  getFeaturedReels,
  getProfileCollections,
  getPublicProfile,
  getPublicRecaps,
  getRecentPublicReels,
} from "@/server/social/profiles";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  await connection();
  const { username } = await params;
  // Metadata is always computed as an anonymous visitor: private data can never reach it.
  const p = await getPublicProfile(username, null);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  const description = p.bio ? p.bio.slice(0, 160) : `${p.displayName}'s saved reels and collections.`;
  return {
    title: `${p.displayName} (@${p.username})`,
    description,
    openGraph: { title: `${p.displayName} (@${p.username})`, description, type: "profile" },
  };
}

export default function PublicProfilePage({ params }: PageProps<"/u/[username]">) {
  return (
    <PublicShell>
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function ProfileContent({ params }: { params: PageProps<"/u/[username]">["params"] }) {
  await connection(); // session + DB reads are request-time only
  const { username } = await params;
  const viewer = await getSessionUser().catch(() => null);
  const viewerId = viewer?.id ?? null;
  const profile = await getPublicProfile(username, viewerId);
  // Private, suspended, blocked (either way) and missing all look identical.
  if (!profile) notFound();

  const [collections, recent, recaps, featuredReels] = await Promise.all([
    getProfileCollections(profile.userId, viewerId),
    getRecentPublicReels(profile.userId, viewerId, 12),
    getPublicRecaps(profile.userId, viewerId),
    getFeaturedReels(profile.userId, profile.featuredBookmarkIds, viewerId),
  ]);
  const featured = collections.find((c) => c.id === profile.featuredCollectionId) ?? null;

  return (
    <ProfileView
      profile={profile}
      collections={collections}
      featured={featured}
      featuredReels={featuredReels}
      recent={recent}
      recaps={recaps}
      signedIn={Boolean(viewer)}
    />
  );
}
