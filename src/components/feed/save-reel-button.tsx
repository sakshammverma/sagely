"use client";

import Link from "next/link";
import { useState } from "react";
import { BookmarkPlus } from "lucide-react";
import { useMe } from "@/components/app/me";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/interactive";
import { LoadError } from "@/components/ui/load-error";
import { useToast } from "@/components/ui/toast";
import { useCollections, useReturnFocus } from "./client";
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
  const { collections, error, refresh } = useCollections(true);
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  useReturnFocus();
  const requestClose = () => (dirty ? setAsking(true) : onClose());
  return (
    <>
      <Dialog open={!asking} onClose={requestClose} size="lg" title="Save to My Feed" description="We save the link and your notes — never the video.">
        {error && !collections ? <LoadError className="mb-4" title="Couldn’t load your collections" message={error} onRetry={refresh} /> : null}
        <SaveComposer
          bare
          initialUrl={url}
          collections={collections}
          onDirtyChange={setDirty}
          onCancel={requestClose}
          onSaved={(r) => {
            toast(r.existed ? "Updated — it was already in your feed" : "Saved to My Feed");
            onClose();
          }}
        />
      </Dialog>
      <ConfirmDialog
        open={asking}
        title="Discard this save?"
        description="The link hasn’t been saved and what you added will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={onClose}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
