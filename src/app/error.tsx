"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto grid min-h-[60dvh] max-w-md place-items-center px-6 py-16 text-center">
      <div>
        <h1 className="font-display text-[36px] leading-tight">Something went wrong</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
          Your saved drafts are safe. Try again, and if it keeps happening, email{" "}
          <a href={`mailto:${BRAND.supportEmail}`} className="text-primary underline underline-offset-2">
            {BRAND.supportEmail}
          </a>
          .
        </p>
        <Button className="mt-6" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
