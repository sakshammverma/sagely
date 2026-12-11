import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ExploreSkeleton, ExploreView } from "@/components/explore/explore-view";
import { PublicShell } from "@/components/public/public-shell";
import { getSessionUser } from "@/server/auth";
import { normalizeCategory, normalizeQuery } from "@/server/social/explore";

export const metadata: Metadata = {
  title: "Explore public collections",
  description: "Browse public reel collections, trending saves and people curating the internet — no account needed.",
};

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  return (
    <PublicShell wide>
      <Suspense fallback={<ExploreSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicShell>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/explore">["searchParams"] }) {
  await connection(); // session + DB reads are request-time only
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const viewer = await getSessionUser().catch(() => null);
  return (
    <ExploreView
      viewerId={viewer?.id ?? null}
      q={normalizeQuery(one(sp.q))}
      category={normalizeCategory(one(sp.category))}
      basePath="/explore"
    />
  );
}
