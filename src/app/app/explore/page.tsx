import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ExploreSkeleton, ExploreView } from "@/components/explore/explore-view";
import { getSessionUser } from "@/server/auth";
import { normalizeCategory, normalizeQuery } from "@/server/social/explore";

export const metadata: Metadata = { title: "Explore" };

/** In-app Explore: same public data, plus "From people you follow" when signed in. */
export default function AppExplorePage({ searchParams }: PageProps<"/app/explore">) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/app/explore">["searchParams"] }) {
  await connection(); // session + DB reads are request-time only
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const viewer = await getSessionUser().catch(() => null);
  return (
    <ExploreView
      viewerId={viewer?.id ?? null}
      q={normalizeQuery(one(sp.q))}
      category={normalizeCategory(one(sp.category))}
      basePath="/app/explore"
      inApp
    />
  );
}
