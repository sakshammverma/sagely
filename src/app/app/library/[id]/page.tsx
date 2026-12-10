import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { CreationDetail } from "@/components/dashboard/creation-detail";

export default function CreationPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-80 rounded-[var(--radius-card)]" />
        </div>
      }
    >
      <CreationDetail />
    </Suspense>
  );
}
