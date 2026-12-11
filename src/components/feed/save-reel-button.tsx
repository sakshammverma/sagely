"use client";

import Link from "next/link";
import { useState } from "react";
import { BookmarkPlus } from "lucide-react";
import { useMe } from "@/components/app/me";
import { Dialog } from "@/components/ui/interactive";
import { useToast } from "@/components/ui/toast";
import { useCollections } from "./client";
import { SaveComposer } from "./save-composer";

const cls =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink-soft transition hover:border-line-strong hover:text-ink";

/** "Save to collection" for a source link (used in the studio). Signed-out users go via sign-in, then land in the save flow. */
export function SaveReelButton({ url }: { url: string }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (me.loading) return null;
  if (!me.data?.user) {
    const next = `/app/feed?save=${encodeURIComponent(url)}`;
    return (
      <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className={cls}>
        <BookmarkPlus className="size-3.5" /> Save to collection
      </Link>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cls}>
        <BookmarkPlus className="size-3.5" /> Save to collection
      </button>
      {open ? <SaveDialog url={url} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SaveDialog({ url, onClose }: { url: string; onClose: () => void }) {
  const toast = useToast();
  const { collections } = useCollections(true);
  return (
    <Dialog open onClose={onClose} size="lg" title="Save to My Feed" description="We save the link and your notes — never the video.">
      <SaveComposer
        bare
        initialUrl={url}
        collections={collections ?? []}
        onCancel={onClose}
        onSaved={(r) => {
          toast(r.existed ? "Updated — it was already in your feed" : "Saved to My Feed");
          onClose();
        }}
      />
    </Dialog>
  );
}
