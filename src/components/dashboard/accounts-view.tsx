"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, ArrowRight, Check, Copy, Minus, Unplug, X as XMark } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { LoadError } from "@/components/ui/load-error";
import { InstagramIcon, LinkedInIcon, XIcon, YouTubeIcon } from "@/components/ui/platform-icons";
import { useToast } from "@/components/ui/toast";
import { useActiveProfile, useHydrated, workspace } from "@/lib/store";
import type { Capabilities } from "@/lib/use-capabilities";
import { cn, formatRelative } from "@/lib/utils";

const ERRORS: Record<string, string> = {
  not_configured: "LinkedIn sign-in isn’t configured on this deployment yet.",
  cancelled: "You cancelled the LinkedIn sign-in. Nothing was connected.",
  invalid_state: "The sign-in session expired or didn’t match. Please try again.",
  token_exchange_failed: "LinkedIn didn’t accept the sign-in. Check the app’s client secret and redirect URL.",
  profile_unavailable: "Signed in, but LinkedIn didn’t return your profile. Please try again.",
  network: "Couldn’t reach LinkedIn. Check your connection and retry.",
};

type Access = { label: string; state: "yes" | "no" | "soon" | "unknown"; detail?: string };

const STATE_LABEL: Record<Access["state"], string> = {
  yes: "Available",
  no: "Not available",
  soon: "Coming soon",
  unknown: "Not known yet",
};

const fetchCapabilities = () =>
  fetch("/api/capabilities")
    .then((r) => (r.ok ? (r.json() as Promise<Capabilities>) : null))
    .catch(() => null);

/** Unlike useCapabilities(), this tells a failed check from a slow one, because the whole page depends on it. */
function useCapabilityCheck() {
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [failed, setFailed] = useState(false);
  const apply = useCallback((next: Capabilities | null) => {
    if (next) setCaps(next);
    setFailed(!next);
  }, []);
  useEffect(() => {
    let alive = true;
    void fetchCapabilities().then((next) => {
      if (alive) apply(next);
    });
    return () => {
      alive = false;
    };
  }, [apply]);
  return { caps, failed, retry: () => fetchCapabilities().then(apply) };
}

export function AccountsView() {
  const { caps, failed, retry } = useCapabilityCheck();
  const hydrated = useHydrated();
  const profile = useActiveProfile();
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  // Handle the OAuth round-trip result exactly once, then clean the URL.
  useEffect(() => {
    if (handled.current || !hydrated) return;
    const status = params.get("linkedin");
    if (!status) return;
    handled.current = true;
    if (status === "connected") {
      const name = params.get("name") || "LinkedIn member";
      const picture = params.get("picture");
      const pid = workspace.ensureProfile();
      workspace.setLinkedIn(pid, { name, picture, connectedAt: new Date().toISOString() });
      toast(`Connected LinkedIn as ${name}`);
    } else if (status === "error") {
      const reason = params.get("reason") ?? "";
      // Async so the state update isn't synchronous inside the effect body.
      queueMicrotask(() => setError(ERRORS[reason] ?? `LinkedIn sign-in failed (${reason || "unknown error"}).`));
    }
    const next = params.get("next");
    const goBack = status === "connected" && next && /^\/app(\/[a-z0-9-]*)*$/.test(next);
    router.replace(goBack ? next : "/app/accounts", { scroll: false });
  }, [params, hydrated, router, toast]);

  const linkedin = profile?.linkedin ?? null;
  const checking = failed ? "We couldn’t check whether this is set up" : "Checking…";
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <PageHeader
        title="Connected Accounts"
        description="What Sagely can access on each platform — and what it can’t. No integration is ever simulated."
      />

      {error ? (
        <div role="alert" className="mb-6 flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft/70 px-4 py-3 text-[13.5px]">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
          <p className="flex-1 text-ink-soft">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss"
            className="-my-1.5 -mr-2 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:text-ink"
          >
            <XMark className="size-4" />
          </button>
        </div>
      ) : null}

      {failed ? (
        <LoadError
          className="mb-6"
          title="Couldn’t check what’s set up"
          message="We couldn’t reach the server to see which connections are available."
          onRetry={retry}
        />
      ) : null}

      <SectionTitle>Publishing & Brand DNA</SectionTitle>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AccountCard
          icon={<LinkedInIcon className="size-5 text-linkedin" />}
          name="LinkedIn"
          role="Profile for Brand DNA · publishing later"
          status={
            !hydrated || (!caps && !linkedin) ? null : linkedin ? (
              <Badge tone="green" dot>
                Connected
              </Badge>
            ) : caps?.linkedin ? (
              <Badge tone="outline">Not connected</Badge>
            ) : (
              <Badge tone="warn">Setup required</Badge>
            )
          }
          access={[
            { label: "Name, profile photo and email", state: "yes", detail: "Sign In with LinkedIn (OpenID Connect)" },
            {
              label: "Your past posts",
              state: "no",
              detail: "LinkedIn only grants this to approved Community Management API partners",
            },
            { label: "Post analytics", state: "no", detail: "Partner-only API — log metrics manually instead" },
            { label: "Publishing to your feed", state: "soon", detail: "Planned via w_member_social" },
          ]}
          footer={
            !hydrated || (!caps && !linkedin) ? (
              failed ? null : <Skeleton className="h-10 w-40" />
            ) : linkedin ? (
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={linkedin.name} picture={linkedin.picture} />
                  <div className="min-w-0">
                    <p className="break-words text-[13.5px] font-medium">{linkedin.name}</p>
                    <p className="text-[12px] text-muted">
                      Connected {formatRelative(linkedin.connectedAt)} · {profile?.name}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  leading={<Unplug className="size-3.5" />}
                  onClick={() => {
                    if (profile) workspace.setLinkedIn(profile.id, null);
                    toast("LinkedIn disconnected", "info");
                  }}
                >
                  Disconnect
                </Button>
              </div>
            ) : caps?.linkedin ? (
              // Full navigation (not <Link>): the OAuth flow leaves the app.
              // eslint-disable-next-line @next/next/no-html-link-for-pages
              <a href="/api/auth/linkedin/start" className={buttonClass()}>
                <LinkedInIcon className="size-4" />
                Connect LinkedIn
              </a>
            ) : (
              <SetupSteps
                vars={["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"]}
                extra={
                  <>
                    Create an app at the LinkedIn Developer Portal, add the “Sign In with LinkedIn using OpenID
                    Connect” product, and set this redirect URL:
                    <CopyLine value={`${origin}/api/auth/linkedin/callback`} />
                  </>
                }
              />
            )
          }
        >
          <div className="rounded-xl bg-accent-soft/70 px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-soft">
            <span className="font-medium text-primary-deep">Want your posts in Brand DNA?</span> Download your LinkedIn
            data archive (Settings → Data privacy → Get a copy of your data), then upload <code className="rounded bg-surface px-1 font-mono text-[11.5px]">Shares.csv</code>{" "}
            on the{" "}
            <Link href="/app/brand-dna" className="font-medium text-primary underline-offset-2 hover:underline">
              Brand DNA page
            </Link>
            .
          </div>
        </AccountCard>

        <AccountCard
          icon={<XIcon className="size-[18px] text-x" />}
          name="X (Twitter)"
          role="Publishing & metrics"
          status={!caps ? null : caps.x ? <Badge tone="outline">Configured</Badge> : <Badge tone="neutral">Coming soon</Badge>}
          access={[
            { label: "Publishing posts & threads", state: "soon", detail: "Requires X API access (paid tiers)" },
            { label: "Post metrics import", state: "soon", detail: "Availability depends on your X API tier" },
            { label: "Manual metric tracking", state: "yes", detail: "Log impressions & engagement on the Performance page" },
          ]}
          footer={
            !caps ? (
              failed ? null : <Skeleton className="h-10 w-40" />
            ) : caps.x ? (
              <p className="text-[13px] text-muted">
                Credentials detected. The X connection flow ships with direct publishing.
              </p>
            ) : (
              <SetupSteps vars={["X_CLIENT_ID", "X_CLIENT_SECRET"]} extra="X integration is on the roadmap. Until then, copy posts into X and log their metrics manually." />
            )
          }
        />
      </div>

      <SectionTitle className="mt-10">Video sources</SectionTitle>
      <div className="grid grid-cols-1 gap-5 pb-10 lg:grid-cols-2">
        <AccountCard
          icon={<YouTubeIcon className="size-5 text-youtube" />}
          name="YouTube"
          role="Source videos"
          status={<Badge tone="green" dot>Ready</Badge>}
          access={[
            { label: "Title, channel & thumbnail", state: "yes", detail: "Public oEmbed endpoint, no account needed" },
            !caps
              ? { label: "Transcripts", state: "unknown", detail: checking }
              : caps.transcripts
              ? { label: "Transcripts", state: "yes", detail: "Via the transcript provider configured on this server" }
              : {
                  label: "Automatic transcripts",
                  state: "no",
                  detail: caps.audioTranscription
                    ? "Paste text, upload captions (.srt, .vtt, .txt), or upload the audio/video to transcribe it"
                    : "No transcript provider configured — paste text or upload a caption file (.srt, .vtt, .txt)",
                },
            { label: "Private or age-restricted videos", state: "no", detail: "We’ll tell you clearly when a video can’t be read" },
          ]}
        />
        <AccountCard
          icon={<InstagramIcon className="size-5 text-instagram" />}
          name="Instagram"
          role="Source Reels"
          status={
            !caps ? null : caps.instagramMetadata ? (
              <Badge tone="green" dot>
                Ready
              </Badge>
            ) : (
              <Badge tone="neutral">Manual</Badge>
            )
          }
          access={[
            !caps
              ? { label: "Caption, author & thumbnail", state: "unknown", detail: checking }
              : caps.instagramMetadata
              ? { label: "Caption, author & thumbnail", state: "yes", detail: "Meta oEmbed (configured)" }
              : {
                  label: "Caption, author & thumbnail",
                  state: "no",
                  detail: "Needs META_OEMBED_ACCESS_TOKEN (Meta oEmbed Read)",
                },
            {
              label: "Reel audio / transcript",
              state: "no",
              detail: "Not available through Instagram’s public APIs — paste the transcript or caption",
            },
            { label: "Private accounts", state: "no", detail: "Never accessed" },
          ]}
        />
      </div>
    </>
  );
}

function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={cn("mb-4 text-[12px] font-medium uppercase tracking-[0.14em] text-muted", className)}>{children}</h2>
  );
}

function AccountCard({
  icon,
  name,
  role,
  status,
  access,
  footer,
  children,
}: {
  icon: ReactNode;
  name: string;
  role: string;
  status: ReactNode;
  access: Access[];
  footer?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Card className="flex animate-fade-up flex-col">
      <div className="flex items-start justify-between gap-3 p-5 sm:p-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-canvas">{icon}</span>
          <div>
            <h3 className="text-[15.5px] font-semibold">{name}</h3>
            <p className="text-[12.5px] text-muted">{role}</p>
          </div>
        </div>
        {status}
      </div>
      <div className="flex-1 space-y-4 px-5 pb-5 sm:px-6">
        <div>
          <p className="mb-2 text-[11.5px] font-medium uppercase tracking-[0.12em] text-faint">What Sagely can access</p>
          <ul className="space-y-2.5">
            {access.map((a) => (
              <li key={a.label} className="flex gap-2.5">
                <span
                  className={cn(
                    "mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full",
                    a.state === "yes" && "bg-accent text-primary",
                    (a.state === "no" || a.state === "unknown") && "bg-cream text-muted",
                    a.state === "soon" && "bg-info-soft text-info",
                  )}
                  aria-hidden
                >
                  {a.state === "yes" ? (
                    <Check className="size-3" />
                  ) : a.state === "no" || a.state === "unknown" ? (
                    <Minus className="size-3" />
                  ) : (
                    <ArrowRight className="size-3" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] leading-snug text-ink">
                    <span className="sr-only">{STATE_LABEL[a.state]}: </span>
                    {a.label}
                    {a.state === "soon" ? (
                      <span className="ml-1.5 text-[11px] font-medium text-info" aria-hidden>
                        Soon
                      </span>
                    ) : null}
                  </p>
                  {a.detail ? <p className="mt-0.5 text-[12px] leading-snug text-muted">{a.detail}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
        {children}
      </div>
      {footer ? <div className="flex items-center border-t border-line bg-canvas/50 px-5 py-4 sm:px-6">{footer}</div> : null}
    </Card>
  );
}

function SetupSteps({ vars, extra }: { vars: string[]; extra?: ReactNode }) {
  return (
    <div className="w-full min-w-0 text-[12.5px] leading-relaxed text-muted">
      <p className="font-medium text-ink-soft">Not configured on this deployment</p>
      <p className="mt-1">
        Add{" "}
        {vars.map((v, i) => (
          <span key={v}>
            <code className="rounded bg-cream px-1 py-px font-mono text-[11.5px] text-ink">{v}</code>
            {i < vars.length - 1 ? " and " : ""}
          </span>
        ))}{" "}
        to the server environment. {extra}
      </p>
    </div>
  );
}

function Avatar({ name, picture }: { name: string; picture: string | null }) {
  // LinkedIn picture links expire.
  const [broken, setBroken] = useState<string | null>(null);
  return picture && picture !== broken ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={picture} alt="" onError={() => setBroken(picture)} className="size-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-linkedin text-[13px] font-semibold text-surface" aria-hidden>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function CopyLine({ value }: { value: string }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast("Redirect URL copied");
    } catch {
      toast("Couldn’t access the clipboard. Select the URL and copy it yourself.", "error");
    }
  };
  return (
    <span className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5">
      <code className="min-w-0 flex-1 select-all break-all font-mono text-[11.5px] text-ink">{value}</code>
      <button
        type="button"
        aria-label="Copy redirect URL"
        onClick={copy}
        className="-my-1 -mr-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-cream hover:text-ink"
      >
        <Copy className="size-3.5" />
      </button>
    </span>
  );
}
