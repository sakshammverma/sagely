import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionDetail, DetailSkeleton } from "@/components/collections/collection-detail";

export const metadata: Metadata = { title: "Collection" };

export default function CollectionPage({ params }: PageProps<"/app/collections/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      {params.then(({ id }) => (
        <CollectionDetail key={id} id={id} />
      ))}
    </Suspense>
  );
}
