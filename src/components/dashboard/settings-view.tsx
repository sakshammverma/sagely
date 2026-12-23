"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Download, FlaskConical, HardDrive, MonitorSmartphone, Share, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useMe } from "@/components/app/me";
import { useUpgrade } from "@/components/app/upgrade";
import { Button, LinkButton } from "@/components/ui/button";
import { Dialog, Segmented } from "@/components/ui/interactive";
import { Badge, Card, Input, Label, Progress, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { PLANS, getPlan, type PlanId } from "@/lib/plans";
import { useHydrated, useWorkspace, workspace } from "@/lib/store";
import { authClient, unreachable } from "@/lib/auth-client";
import { useCapabilities, type Capabilities } from "@/lib/use-capabilities";
import { useSyncStatus } from "@/lib/workspace-sync";
import { cn } from "@/lib/utils";
import { downloadFile } from "./helpers";

export function SettingsView() {
  return (
    <>
      <PageHeader title="Settings" description="Your workspace, plan, data and device." />
      <div className="mx-auto max-w-3xl space-y-6 pb-12 lg:mx-0">
        <ProfileSection />
        <AccountSection />
        <PlanSection />
        <IntegrationsSection />
        <InstallSection />
        <DataSection />
      </div>
    </>
  );
}

function Section({
  title,
  description,
  icon,
  children,
  action,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="animate-fade-up">
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          {icon ? <span className="mt-0.5 text-sage">{icon}</span> : null}
          <div>
            <h2 className="text-[15px] font-semibold">{title}</h2>
            {description ? <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{description}</p> : null}
          </div>
        </div>
        {action}
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </Card>
  );
}

/* ── Profile ──────────────────────────────────────────────── */

function ProfileSection() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  if (!hydrated) return <Skeleton className="h-40 rounded-[var(--radius-card)]" />;
  return <ProfileForm key={ws.profile.name} initial={ws.profile.name} />;
}

function ProfileForm({ initial }: { initial: string }) {
  const toast = useToast();
  const [name, setName] = useState(initial);
  const dirty = name.trim() !== initial;
  return (
    <Section title="Profile" description="Used to personalise your workspace.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          workspace.setProfileName(name.trim());
          toast("Profile saved");
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <Label htmlFor="profile-name">Your name</Label>
          <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maya Lin" />
        </div>
        <Button type="submit" variant="secondary" disabled={!dirty}>
          Save
        </Button>
      </form>
    </Section>
  );
}

/* ── Account ──────────────────────────────────────────────── */

function AccountSection() {
  const me = useMe();
  const caps = useCapabilities();
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (me.loading) return <Skeleton className="h-32 rounded-[var(--radius-card)]" />;
  const user = me.data?.user;

  if (!user) {
    return (
      <Section title="Account" description="Your drafts are only on this device. Sign in to back them up and use them anywhere.">
        <div className="flex flex-wrap gap-2">
          <LinkButton href="/sign-up?next=/app/settings">Create an account</LinkButton>
          <LinkButton href="/sign-in?next=/app/settings" variant="secondary">
            Sign in
          </LinkButton>
        </div>
      </Section>
    );
  }

  async function resend() {
    setBusy(true);
    const res = await authClient.sendVerificationEmail({ email: user!.email, callbackURL: "/app/settings" }).catch(unreachable);
    setBusy(false);
    if (res.error) toast("Couldn’t send the email. Try again in a minute.", "error");
    else setSent(true);
  }

  return (
    <Section title="Account" description="Your studio is backed up to this account.">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-medium">{user.email}</span>
          {user.emailVerified ? (
            <Badge tone="green" dot>
              Confirmed
            </Badge>
          ) : (
            <Badge tone="warn">Not confirmed</Badge>
          )}
        </div>
        {!user.emailVerified && caps?.email ? (
          sent ? (
            <p role="status" className="text-[13px] text-primary">
              Check your inbox for the link.
            </p>
          ) : (
            <Button size="sm" variant="secondary" loading={busy} onClick={resend}>
              Send confirmation email
            </Button>
          )
        ) : null}
      </div>
    </Section>
  );
}

/* ── Plan & usage ─────────────────────────────────────────── */

function PlanSection() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const { open } = useUpgrade();
  const toast = useToast();
  const plan = getPlan(ws.plan);
  const used = hydrated ? ws.usage.generations : 0;

  return (
    <Section
      title="Plan & usage"
      description="Usage resets on the 1st of each month."
      action={
        <Button size="sm" variant="soft" onClick={() => open()}>
          Compare plans
        </Button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-[28px] leading-none">{plan.name}</span>
            <Badge tone={plan.id === "free" ? "neutral" : "green"}>
              {plan.monthly ? `$${plan.monthly}/mo` : "Free"}
            </Badge>
          </div>
          <p className="mt-1.5 text-[13px] text-muted">{plan.blurb}</p>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-[12.5px]">
            <span className="text-muted">Repurposes</span>
            <span className="tabular-nums">
              {used} / {plan.generationsPerMonth}
            </span>
          </div>
          <Progress value={(used / plan.generationsPerMonth) * 100} label="Repurposes used this month" className="mt-2" />
          <p className="mt-2 text-[12px] text-muted">
            {plan.samplesPerProfile} Brand DNA samples · {plan.brandProfiles} brand profile{plan.brandProfiles > 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-dashed border-warn/40 bg-warn-soft/40 p-4">
        <div className="flex items-start gap-2.5">
          <FlaskConical className="mt-0.5 size-4 shrink-0 text-warn" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">Early access</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
              Every plan is free for now. Switch to Pro or Creator to use their features. We don’t take payments yet.
            </p>
            <Segmented
              className="mt-3"
              value={ws.plan}
              onChange={(v: PlanId) => {
                workspace.setPlan(v);
                toast(`${getPlan(v).name} is on`);
              }}
              ariaLabel="Plan"
              options={PLANS.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
        </div>
      </div>
    </Section>
  );
}

/* ── Integrations ─────────────────────────────────────────── */

const INTEGRATIONS: { key: keyof Capabilities; label: string; hint: string }[] = [
  { key: "ai", label: "AI generation", hint: "Drafts, hooks and Brand DNA" },
  { key: "transcripts", label: "YouTube transcripts", hint: "Read from public video links" },
  { key: "audioTranscription", label: "File transcription", hint: "Audio and video you upload" },
  { key: "instagramMetadata", label: "Instagram previews", hint: "Reel titles and thumbnails" },
  { key: "linkedin", label: "LinkedIn", hint: "Name and photo only" },
];

function IntegrationsSection() {
  const caps = useCapabilities();
  return (
    <Section
      title="What’s available"
      description="Features that are switched on for everyone on Sagely right now."
      action={
        <Link
          href="/app/accounts"
          className="-my-1.5 inline-flex items-center gap-1 py-1.5 text-[13px] font-medium text-primary hover:underline"
        >
          Accounts <ArrowRight className="size-3.5" />
        </Link>
      }
    >
      {!caps ? (
        <Skeleton className="h-32" />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {INTEGRATIONS.map((i) => (
            <li
              key={i.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium">{i.label}</p>
                <p className="truncate text-[12px] text-muted">{i.hint}</p>
              </div>
              {caps[i.key] ? (
                <Badge tone="green" dot>
                  On
                </Badge>
              ) : (
                <Badge tone="neutral">Off</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ── Install (PWA) ────────────────────────────────────────── */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function InstallSection() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    queueMicrotask(() => {
      setInstalled(window.matchMedia("(display-mode: standalone)").matches);
      setIsIOS(/iphone|ipad|ipod/i.test(navigator.userAgent));
    });
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <Section
      title="Install the app"
      description="Add Sagely to your home screen or dock for a faster, full-screen experience."
      icon={<MonitorSmartphone className="size-4" />}
    >
      {installed ? (
        <p className="flex items-center gap-2 text-[13.5px] text-primary">
          <ShieldCheck className="size-4" /> You’re using the installed app.
        </p>
      ) : promptEvent ? (
        <Button
          leading={<Download className="size-4" />}
          onClick={async () => {
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            if (choice.outcome === "accepted") setInstalled(true);
            setPromptEvent(null);
          }}
        >
          Install Sagely
        </Button>
      ) : isIOS ? (
        <p className="flex items-start gap-2 text-[13.5px] leading-relaxed text-ink-soft">
          <Share className="mt-0.5 size-4 shrink-0 text-sage" />
          <span>
            In Safari, tap <span className="font-medium">Share</span>, then{" "}
            <span className="font-medium">Add to Home Screen</span>.
          </span>
        </p>
      ) : (
        <p className="text-[13.5px] leading-relaxed text-muted">
          Your browser hasn’t offered installation yet. In Chrome or Edge, use the install icon in the address bar; on
          iPhone, use Safari’s <span className="font-medium text-ink-soft">Share → Add to Home Screen</span>.
        </p>
      )}
    </Section>
  );
}

/* ── Data & privacy ───────────────────────────────────────── */

function DataSection() {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const toast = useToast();
  const me = useMe();
  const sync = useSyncStatus();
  const signedIn = Boolean(me.data?.user);
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState("");

  const counts = [
    { label: "creations", n: ws.creations.length },
    { label: "brand profiles", n: ws.brandProfiles.length },
    { label: "tracked posts", n: ws.published.length },
    { label: "planned posts", n: ws.planned.length },
  ];

  return (
    <Section
      title="Data & privacy"
      description={
        signedIn
          ? "Drafts, Brand DNA, tracked posts and plans are saved to your account and on this device."
          : "Your studio lives only in this browser until you sign in."
      }
      icon={<HardDrive className="size-4" />}
    >
      <p className="text-[13px] leading-relaxed text-muted">
        {hydrated
          ? counts.map((c, i) => (
              <span key={c.label}>
                <span className="font-medium tabular-nums text-ink">{c.n}</span> {c.label}
                {i < counts.length - 1 ? " · " : ""}
              </span>
            ))
          : "…"}
        <br />
        {sync.state === "error" ? (
          <span role="status" className="text-warn">
            Not backed up right now: {sync.message}
          </span>
        ) : signedIn ? (
          sync.state === "syncing" ? "Saving to your account…" : "Backed up to your account."
        ) : (
          "Clearing your browser data means starting over, so sign in or export a backup first."
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          leading={<Download className="size-4" />}
          onClick={() => {
            downloadFile(
              `sagely-workspace-${new Date().toISOString().slice(0, 10)}.json`,
              workspace.exportJson(),
              "application/json",
            );
            toast("Workspace exported");
          }}
        >
          Export workspace (JSON)
        </Button>
        <Button variant="danger" leading={<Trash2 className="size-4" />} onClick={() => setConfirm(true)}>
          Delete studio data
        </Button>
      </div>

      <Dialog
        open={confirm}
        onClose={() => {
          setConfirm(false);
          setTyped("");
        }}
        title="Delete everything?"
        description={`This permanently removes all drafts, Brand DNA profiles, tracked posts, plans and settings from ${signedIn ? "your account and every device" : "this browser"}.`}
      >
        <Label htmlFor="confirm-delete">
          Type <span className="font-mono text-ink">delete</span> to confirm
        </Label>
        <Input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        <div className={cn("mt-5 flex justify-end gap-2")}>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirm(false);
              setTyped("");
            }}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={typed.trim().toLowerCase() !== "delete"}
            onClick={() => {
              workspace.reset();
              setConfirm(false);
              setTyped("");
              toast("Studio data deleted", "info");
            }}
          >
            Delete everything
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}
