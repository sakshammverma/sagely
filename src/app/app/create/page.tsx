"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Studio } from "@/components/studio/studio";
import { Skeleton } from "@/components/ui/primitives";

function StudioFromParams() {
  const params = useSearchParams();
  return <Studio initialUrl={params.get("url")} sampleKey={params.get("sample")} fromId={params.get("from")} />;
}

export default function CreatePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-12 w-48" />
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <Skeleton className="h-72 rounded-3xl" />
            <Skeleton className="h-96 rounded-3xl" />
          </div>
        </div>
      }
    >
      <StudioFromParams />
    </Suspense>
  );
}
