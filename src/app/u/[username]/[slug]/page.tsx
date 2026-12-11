import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CollectionSkeleton, CollectionView } from "@/components/profile/collection-view";
import { PublicShell } from "@/components/public/public-shell";
import { getSessionUser } from "@/server/auth";
import { getPublicCollection } from "@/server/social/profiles";

export async function generateMetadata({ params }: PageProps<"/u/[username]/[slug]">): Promise<Metadata> {
  await connection();
  const { username, slug } = await params;
  const page = await getPublicCollection(username, slug, null); // anonymous view only
  if (!page) return { title: "Collection not found", robots: { index: false } };
  const c = page.collection;
  const description = c.description || `${c.itemCount} saved reels curated by @${c.owner.username}.`;
  return {
    title: `${c.name} · @${c.owner.username}`,
    description,
    openGraph: { title: c.name, description, images: c.coverThumbnail ? [c.coverThumbnail] : undefined },
  };
}

export default function PublicCollectionPage({ params }: PageProps<"/u/[username]/[slug]">) {
  return (
    <PublicShell wide>
      <Suspense fallback={<CollectionSkeleton />}>
        <Content params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function Content({ params }: { params: PageProps<"/u/[username]/[slug]">["params"] }) {
  await connection(); // session + DB reads are request-time only
  const { username, slug } = await params;
  const viewer = await getSessionUser().catch(() => null);
  const page = await getPublicCollection(username, slug, viewer?.id ?? null);
  if (!page) notFound();
  return <CollectionView page={page} signedIn={Boolean(viewer)} sharePath={`/u/${page.collection.owner.username}/${page.collection.slug}`} />;
}
