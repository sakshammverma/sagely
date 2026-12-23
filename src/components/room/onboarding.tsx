"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Eye, Fingerprint, HeartHandshake, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Badge, Card, Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { postJson, requestJson } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProfileForm } from "./profile-form";
import type { RoomStateResult } from "./room-shell";

/** YYYY-MM-DD in the person’s own time zone. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const STEPS = ["About", "Verify age", "Your profile"];

export function Onboarding({ state, onDone }: { state: RoomStateResult; onDone: () => void }) {
  const [consented, setConsented] = useState(false);
  const step = state.status === "needs_consent" && !consented ? 0 : state.status === "needs_profile" ? 2 : 1;
  const panel = useRef<HTMLDivElement>(null);
  const shownStep = useRef(step);

  // Each step replaces the one before, often from the bottom of a long card: start the new one at its top.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  }, [step]);

  if (state.status === "failed") {
    return (
      <Card className="mx-auto max-w-xl p-7 text-center">
        <AlertTriangle className="mx-auto mb-3 size-7 text-warn" />
        <h2 className="font-display text-[26px]">The Room is for adults only</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Age verification didn’t pass for this account, so The Room isn’t available. Everything else in the app works as usual.
        </p>
      </Card>
    );
  }

  return (
    <div ref={panel} tabIndex={-1} role="group" aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} className="mx-auto max-w-3xl scroll-mt-20">
      <ol className="mb-6 flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[12.5px] sm:gap-x-2">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className="flex items-center gap-1.5 whitespace-nowrap sm:gap-2">
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full border text-[11.5px] font-semibold",
                i < step ? "border-primary bg-primary text-[#fbfaf5]" : i === step ? "border-primary text-primary" : "border-line text-faint",
              )}
            >
              {i < step ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
            </span>
            <span className={cn(i === step ? "font-medium text-ink" : "text-muted")}>{s}</span>
            {i < STEPS.length - 1 ? <span aria-hidden className="h-px w-3 bg-line sm:mx-1 sm:w-6" /> : null}
          </li>
        ))}
      </ol>
      {step === 0 ? <Consent onAccept={() => setConsented(true)} /> : null}
      {step === 1 ? <VerifyAge mode={state.mode} onVerified={onDone} /> : null}
      {step === 2 ? (
        <Card className="p-6 sm:p-7">
          <h2 className="font-display text-[28px] leading-tight">Create your Room profile</h2>
          <p className="mb-6 mt-1.5 text-[14px] text-muted">
            This is separate from your public profile. Only verified Room members you’re compatible with can see it.
          </p>
          <ProfileForm state={state} onSaved={onDone} submitLabel="Enter The Room" />
          <LeaveRoom
            onLeft={() => {
              setConsented(false);
              onDone();
            }}
          />
        </Card>
      ) : null}
    </div>
  );
}

function Consent({ onAccept }: { onAccept: () => void }) {
  const [agree, setAgree] = useState(false);
  const points = [
    { icon: Lock, title: "Opt-in and separate", body: "Your Room profile is separate from your public profile. Nothing from The Room appears on your public page or in search." },
    { icon: ShieldCheck, title: "Verified adults only", body: "Everyone in The Room has passed an age check (18+). Unverified accounts can’t see or be seen." },
    { icon: Eye, title: "What others see", body: "Your Room name, photo, age, city (name only — never your location), intro, interests, and saves you choose from your public collections." },
    { icon: Sparkles, title: "How compatibility works", body: "Shared interests and hobbies you pick, shared connection goals, the categories of your public saves, and city name. We never use private saves and never infer sensitive traits." },
    { icon: HeartHandshake, title: "Mutual consent", body: "You only match — and can only message — when you both like each other. Unmatch, block or report at any time." },
  ];
  return (
    <Card className="p-6 sm:p-7">
      <h2 className="font-display text-[28px] leading-tight">Before you join</h2>
      <ul className="mt-5 space-y-4">
        {points.map((p) => (
          <li key={p.title} className="flex gap-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
              <p.icon className="size-[18px]" />
            </span>
            <span>
              <span className="block text-[14px] font-medium text-ink">{p.title}</span>
              <span className="block text-[13.5px] leading-relaxed text-muted">{p.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <label className="mt-6 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-line bg-canvas p-3.5 text-[13.5px] text-ink-soft">
        <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#355b45]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        I want to join The Room. I understand it’s for adults only, that I can pause or delete my Room data at any time, and that I’ll treat people with respect.
      </label>
      <Button className="mt-5" disabled={!agree} onClick={onAccept}>
        Continue to age verification
      </Button>
    </Card>
  );
}

function VerifyAge({ mode, onVerified }: { mode: RoomStateResult["mode"]; onVerified: () => void }) {
  const [birthDate, setBirthDate] = useState("");
  const [attest, setAttest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (mode === "unavailable") {
    return (
      <Card className="p-7">
        <Fingerprint className="mb-3 size-7 text-sage" />
        <h2 className="font-display text-[26px] leading-tight">Age verification isn’t available yet</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          The Room only opens to members whose age has been verified by a trusted provider. This deployment doesn’t have one
          configured yet, so we can’t let anyone in. We won’t substitute an honour system.
        </p>
      </Card>
    );
  }

  if (mode === "provider") {
    async function start() {
      setBusy(true);
      setError(null);
      const r = await postJson<{ redirectUrl: string }>("/api/room/verify/start", {});
      if (r.ok) window.location.href = r.redirectUrl;
      else {
        setBusy(false);
        setError(r.error.message);
      }
    }
    return (
      <Card className="p-7">
        <Fingerprint className="mb-3 size-7 text-sage" />
        <h2 className="font-display text-[26px] leading-tight">Verify your age</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          You’ll be sent to our verification partner. We only receive whether you’re 18+ and your date of birth.
        </p>
        {error ? <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p> : null}
        <Button className="mt-5" loading={busy} onClick={start}>
          Start verification
        </Button>
      </Card>
    );
  }

  async function submit() {
    // A mistyped year would fail the age check for good, so catch impossible dates here.
    if (birthDate < "1900-01-01" || birthDate > today()) return setError("Enter a valid date of birth.");
    setBusy(true);
    setError(null);
    const r = await postJson<{ status: string }>("/api/room/verify", { birthDate, consent: true, attest: true });
    setBusy(false);
    if (r.ok) onVerified();
    else {
      setError(r.error.message);
      if (r.error.code === "forbidden") setTimeout(onVerified, 1200);
    }
  }

  return (
    <Card className="p-7">
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-warn/40 bg-warn-soft p-3.5 text-[13px] leading-relaxed text-ink-soft">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
        <span>
          <strong className="font-semibold">Development only — not real verification.</strong> This self-attestation exists so
          the flow can be tested locally (ROOM_DEV_AGE_ATTESTATION=1). It is disabled in production, where a verification
          provider is required.
        </span>
      </div>
      <Badge tone="warn">Dev attestation</Badge>
      <h2 className="mt-3 font-display text-[26px] leading-tight">Confirm your age</h2>
      <div className="mt-5 max-w-xs space-y-1.5">
        <Label htmlFor="dob">Date of birth</Label>
        <Input id="dob" type="date" autoComplete="bday" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} min="1900-01-01" max={today()} aria-describedby="dob-hint" />
        <p id="dob-hint" className="text-[12px] text-muted">Used to show your age and confirm you’re 18+. Never shown as a date.</p>
      </div>
      <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[13.5px] text-ink-soft">
        <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[#355b45]" checked={attest} onChange={(e) => setAttest(e.target.checked)} />
        I confirm this is my real date of birth and that I am 18 or older.
      </label>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p> : null}
      <Button className="mt-5" loading={busy} disabled={!birthDate || !attest} onClick={submit}>
        Confirm
      </Button>
    </Card>
  );
}

function LeaveRoom({ onLeft }: { onLeft: () => void }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-6 border-t border-line pt-4 text-[12.5px] text-muted">
      Changed your mind?{" "}
      <button type="button" className="py-1 font-medium text-danger underline-offset-4 hover:underline" onClick={() => setConfirm(true)}>
        Leave The Room and delete my Room data
      </button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Leave The Room?"
        description="This deletes your Room data, including your age check. You can join again later."
        confirmLabel="Leave and delete"
        onConfirm={async () => {
          const r = await requestJson("DELETE", "/api/room/profile");
          if (!r.ok) return toast(r.error.message, "error");
          setConfirm(false);
          toast("Your Room data has been deleted");
          onLeft();
        }}
      />
    </div>
  );
}
