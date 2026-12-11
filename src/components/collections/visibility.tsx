import { Globe, Link2, Lock } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import type { CollectionVisibility } from "@/lib/social-types";

export const VISIBILITY: Record<CollectionVisibility, { label: string; icon: typeof Globe; description: string }> = {
  private: {
    label: "Private",
    icon: Lock,
    description: "Only you can see it. Never shown on your profile, in search, recaps or shared pages.",
  },
  unlisted: {
    label: "Unlisted",
    icon: Link2,
    description: "Anyone with the secret link can view it. Not on your profile, in Explore or search.",
  },
  public: {
    label: "Public",
    icon: Globe,
    description: "Shown on your profile and can appear in Explore — unless your profile is private.",
  },
};

export function VisibilityBadge({ visibility, className }: { visibility: CollectionVisibility; className?: string }) {
  const v = VISIBILITY[visibility];
  const Icon = v.icon;
  return (
    <Badge tone={visibility === "public" ? "green" : visibility === "unlisted" ? "info" : "neutral"} className={className}>
      <Icon className="size-3" /> {v.label}
    </Badge>
  );
}
