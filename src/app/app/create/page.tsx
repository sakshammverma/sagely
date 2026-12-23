"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Studio } from "@/components/studio/studio";
import { Skeleton } from "@/components/ui/primitives";

function StudioFromParams() {
  const params = useSearchParams();
  const url = params.get("url");
  const sample = params.get("sample");
  const from = params.get("from");
  // The studio reads these once, so a link to /app/create with other params needs a fresh one.
  return <Studio key={JSON.stringify([url, sample, from])} initialUrl={url} sampleKey={sample} fromId={from} />;
}

export default function CreatePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-48" />
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <div className="skeleton h-72 rounded-3xl" aria-hidden />
            <div className="skeleton h-96 rounded-3xl" aria-hidden />
          </div>
        </div>
      }
    >
      <StudioFromParams />
    </Suspense>
  );
}
