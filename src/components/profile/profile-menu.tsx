"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Flag, Link2, MoreHorizontal, Share2 } from "lucide-react";
import { BlockConfirmDialog } from "@/components/safety/block-button";
import { ReportDialog, type ReportTargetType } from "@/components/safety/report-dialog";
import { Menu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { requestJson } from "@/lib/api";

/** Overflow menu for public pages: share, report, block. Uses usernames, never internal ids. */
export function ProfileMenu({
  username,
  displayName,
  signedIn,
  isOwner,
  sharePath,
  reportType = "profile",
  reportTargetId,
}: {
  username: string;
  displayName: string;
  signedIn: boolean;
  isOwner: boolean;
  sharePath: string;
  reportType?: ReportTargetType;
  reportTargetId?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [report, setReport] = useState(false);
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function share() {
    const url = `${window.location.origin}${sharePath}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: displayName, url });
        return;
      } catch (err) {
        // Closing the share sheet is a choice, not a failure: don't copy instead.
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      toast(url, "info");
    }
  }

  function needAuth(action: () => void) {
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(sharePath)}`);
      return;
    }
    action();
  }

  async function doBlock() {
    setBusy(true);
    const res = await requestJson("POST", "/api/safety/block", { username });
    setBusy(false);
    setBlock(false);
    if (!res.ok) {
      toast(res.error.message, "error");
      return;
    }
    toast(`Blocked @${username}`);
    router.push("/explore");
  }

  return (
    <>
      <Menu
        label="More options"
        trigger={<MoreHorizontal className="size-4" />}
        triggerClassName="grid size-9 place-items-center rounded-xl border border-line bg-surface text-ink-soft transition hover:border-line-strong hover:text-ink"
        items={[
          {
            label: "Share link",
            icon: typeof navigator !== "undefined" && "share" in navigator ? <Share2 /> : <Link2 />,
            onSelect: share,
          },
          ...(isOwner
            ? []
            : [
                { label: "Report", icon: <Flag />, onSelect: () => needAuth(() => setReport(true)) },
                { label: `Block @${username}`, icon: <Ban />, danger: true, onSelect: () => needAuth(() => setBlock(true)) },
              ]),
        ]}
      />
      <ReportDialog
        targetUsername={username}
        targetType={reportType}
        targetId={reportTargetId}
        open={report}
        onClose={() => setReport(false)}
      />
      <BlockConfirmDialog open={block} who={`@${username}`} busy={busy} onCancel={() => setBlock(false)} onConfirm={doBlock} />
    </>
  );
}
