import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { CollectionSkeleton, CollectionView } from "@/components/profile/collection-view";
import { PublicShell } from "@/components/public/public-shell";
import { getSessionUser } from "@/server/auth";
import { getSharedCollection } from "@/server/social/profiles";

/**
 * Unlisted share links. Never indexed. The link stops working if the owner
 * makes the collection private, makes their profile private, is suspended, or
 * if either person has blocked the other.
 */
export async function generateMetadata({ params }: PageProps<"/c/[token]">): Promise<Metadata> {
  await connection();
  const { token } = await params;
  const page = await getSharedCollection(token, null);
  return {
    title: page ? `${page.collection.name} · @${page.collection.owner.username}` : "Collection not found",
    robots: { index: false, follow: false },
  };
}

export default function SharedCollectionPage({ params }: PageProps<"/c/[token]">) {
  return (
    <PublicShell wide>
      <Suspense fallback={<CollectionSkeleton />}>
        <Content params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function Content({ params }: { params: PageProps<"/c/[token]">["params"] }) {
  await connection(); // session + DB reads are request-time only
  const { token } = await params;
  const viewer = await getSessionUser().catch(() => null);
  const page = await getSharedCollection(token, viewer?.id ?? null);
  if (!page) notFound();
  return <CollectionView page={page} signedIn={Boolean(viewer)} sharePath={`/c/${token}`} unlisted={page.collection.visibility === "unlisted"} />;
}
