"use client";

import { useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** Shown in place of content that failed to load. Always offer onRetry when the request can be repeated. */
export function LoadError({
  message,
  title = "Couldn’t load this",
  onRetry,
  className,
}: {
  message: string;
  title?: string;
  onRetry?: () => void | Promise<unknown>;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-ink">{title}</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button
          size="sm"
          variant="secondary"
          loading={busy}
          leading={<RefreshCw className="size-3.5" />}
          onClick={async () => {
            setBusy(true);
            try {
              await onRetry();
            } finally {
              setBusy(false);
            }
          }}
        >
          Try again
        </Button>
      ) : null}
    </div>
  );
}
