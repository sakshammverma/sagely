"use client";

import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { LinkedInIcon, XIcon } from "@/components/ui/platform-icons";
import { useCapabilities } from "@/lib/use-capabilities";

/**
 * Honest status of analytics imports. Neither is available yet, so manual
 * entry is the supported path — we say exactly why.
 */
export function AnalyticsIntegrations() {
  const caps = useCapabilities();
  const items = [
    {
      key: "linkedin",
      icon: <LinkedInIcon className="size-4 text-linkedin" />,
      name: "LinkedIn analytics import",
      status: "Not available",
      body: caps?.linkedin
        ? "LinkedIn sign-in is configured, but reading post analytics requires LinkedIn’s Community Management API, which is limited to approved partners. Until access is granted, log metrics manually."
        : "Reading post analytics requires LinkedIn’s Community Management API (approved partners only) plus a connected account. Log metrics manually for now.",
    },
    {
      key: "x",
      icon: <XIcon className="size-4" />,
      name: "X analytics import",
      status: caps?.x ? "Ready to connect" : "Not configured",
      body: caps?.x
        ? "X OAuth is configured on this deployment. Post metrics also depend on your X API access tier — we’ll only import the fields X actually returns."
        : "Importing post metrics needs X API access with OAuth 2.0, which isn’t configured on this deployment. Log metrics manually for now.",
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {items.map((i) => (
        <Card key={i.key} className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              {i.icon}
              {i.name}
            </div>
            <Badge tone={i.status === "Ready to connect" ? "green" : "neutral"}>{i.status}</Badge>
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{i.body}</p>
          <Link
            href="/app/accounts"
            className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
          >
            Connected accounts <ArrowRight className="size-3" />
          </Link>
        </Card>
      ))}
      <Card className="bg-accent-soft/50 p-5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          <PenLine className="size-4 text-primary" />
          Manual entry
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Works today on every plan. Copy impressions, reactions, comments and reposts from each post’s analytics a few days after
          publishing. Blank fields are never counted as zero.
        </p>
        <Badge tone="green" className="mt-3">
          Available
        </Badge>
      </Card>
    </div>
  );
}
