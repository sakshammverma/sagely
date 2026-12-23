"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, UserPlus } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { requestJson } from "@/lib/api";

/** Follow toggle + live follower count. Signed-out visitors are sent to sign in and back. */
export function FollowControl({
  username,
  initialFollowing,
  initialFollowers,
  following: followingCount,
  signedIn,
  isOwner,
}: {
  username: string;
  initialFollowing: boolean;
  initialFollowers: number;
  following: number;
  signedIn: boolean;
  isOwner: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const signIn = `/sign-in?next=${encodeURIComponent(`/u/${username}`)}`;
  const [following, setFollowing] = useState(initialFollowing);
  const [followers, setFollowers] = useState(initialFollowers);
  const [busy, setBusy] = useState(false);

  // This component outlives a visit, so pick up counts the server sends on the next one.
  const [seen, setSeen] = useState({ initialFollowing, initialFollowers });
  if (seen.initialFollowing !== initialFollowing || seen.initialFollowers !== initialFollowers) {
    setSeen({ initialFollowing, initialFollowers });
    setFollowing(initialFollowing);
    setFollowers(initialFollowers);
  }

  async function toggle() {
    setBusy(true);
    const res = await requestJson<{ following: boolean; followers: number }>(
      following ? "DELETE" : "POST",
      "/api/follow",
      { username },
    );
    setBusy(false);
    if (!res.ok) {
      if (res.error.code === "unauthorized") return router.push(signIn);
      toast(res.error.message, "error");
      return;
    }
    setFollowing(res.following);
    setFollowers(res.followers);
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-[13.5px] text-ink-soft">
        <strong className="font-semibold tabular-nums text-ink">{followers}</strong> {followers === 1 ? "follower" : "followers"}
        <span className="mx-2 text-faint">·</span>
        <strong className="font-semibold tabular-nums text-ink">{followingCount}</strong> following
      </p>
      {isOwner ? null : !signedIn ? (
        <LinkButton href={signIn} size="sm" leading={<UserPlus className="size-4" />}>
          Follow
        </LinkButton>
      ) : (
        <Button
          size="sm"
          variant={following ? "secondary" : "primary"}
          loading={busy}
          onClick={toggle}
          leading={following ? <Check className="size-4" /> : <UserPlus className="size-4" />}
        >
          {following ? "Following" : "Follow"}
        </Button>
      )}
    </div>
  );
}
