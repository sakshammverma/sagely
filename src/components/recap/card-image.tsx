"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A server-rendered recap card. Rendering can fail, so it offers a retry instead of a broken image. */
export function CardImage({ src, alt }: { src: string; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // On server-rendered pages the image can fail before React attaches onError.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.currentSrc && img.naturalWidth === 0) img.src = img.src;
  }, []);

  if (failedSrc === src) {
    return (
      <div className="flex size-full flex-col items-center justify-center gap-3 px-4 text-center text-[12.5px] text-muted">
        Couldn’t load this card.
        <Button
          size="sm"
          variant="secondary"
          leading={<RefreshCw className="size-3.5" />}
          onClick={() => {
            setAttempt((n) => n + 1);
            setFailedSrc(null);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={attempt ? `${src}&retry=${attempt}` : src}
      alt={alt}
      className="size-full object-cover"
      loading="lazy"
      onError={() => setFailedSrc(src)}
    />
  );
}
