import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicShell } from "@/components/public/public-shell";
import { PublicRecap } from "@/components/recap/public-recap";
import { getSessionUser } from "@/server/auth";
import { buildView, loadRecapForViewer } from "@/server/social/recap";
import { availableCards, formatRange } from "@/server/social/recap-cards";
import { withAvatarUrl } from "@/server/social/recap-api";

async function origin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata({ params }: PageProps<"/r/[id]">): Promise<Metadata> {
  await connection(); // live privacy state — always resolved per request
  const { id } = await params;
  // Metadata is always built as an anonymous visitor would see it.
  const found = await loadRecapForViewer(id, null).catch(() => null);
  if (!found) return { title: "Recap not available", robots: { index: false } };
  const view = await buildView(found.row, "public", found.identity);
  const who = view.identity ? `${view.identity.displayName}’s` : "A";
  const title = `${who} week in reels · ${formatRange(view.weekStart, view.weekEnd)}`;
  const image = `${await origin()}/api/recaps/${id}/card?card=overview&format=feed&v=${encodeURIComponent(view.updatedAt)}`;
  return {
    title,
    description: `${view.personality.title}. ${view.totals.items} reels saved or logged this week.`,
    robots: view.identity ? undefined : { index: false },
    openGraph: { title, images: [{ url: image, width: 1080, height: 1350 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default function RecapPublicPage({ params }: PageProps<"/r/[id]">) {
  return (
    <PublicShell>
      <Suspense fallback={<RecapSkeleton />}>
        <RecapContent params={params} />
      </Suspense>
    </PublicShell>
  );
}

async function RecapContent({ params }: { params: PageProps<"/r/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  const viewer = await getSessionUser().catch(() => null);
  const found = await loadRecapForViewer(id, viewer?.id ?? null);
  if (!found) notFound();
  // Everyone — including the owner — sees the public rendering here.
  const view = await buildView(found.row, "public", found.identity);
  return (
    <PublicRecap
      view={withAvatarUrl(view)}
      cards={availableCards(view)}
      ownerPreview={found.isOwner}
      isPublic={found.row.visibility === "public"}
    />
  );
}

function RecapSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="skeleton h-6 w-48 rounded-lg" />
      <div className="skeleton h-14 w-96 max-w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton h-96 rounded-3xl" />
    </div>
  );
}
