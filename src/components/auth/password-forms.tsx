"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { authClient, unreachable } from "@/lib/auth-client";
import { BRAND } from "@/lib/brand";
import { useCapabilities } from "@/lib/use-capabilities";

function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger">
      {children}
    </p>
  );
}

const TOO_MANY = "Too many attempts. Wait a minute and try again.";

export function ForgotPasswordForm() {
  const caps = useCapabilities();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (caps && !caps.email) {
    return (
      <p className="text-[14px] leading-relaxed text-ink-soft">
        Password reset by email isn’t available yet. Write to{" "}
        <a href={`mailto:${BRAND.supportEmail}`} className="font-medium text-primary underline underline-offset-4">
          {BRAND.supportEmail}
        </a>{" "}
        and we’ll help you get back in.
      </p>
    );
  }
  if (sent) {
    return (
      <div role="status" className="space-y-4 text-[14px] leading-relaxed text-ink-soft">
        <p>
          If there’s an account for <span className="font-medium text-ink">{email.trim()}</span>, a reset link is on its way.
          It works for one hour.
        </p>
        <p className="text-[13px] text-muted">Nothing after a few minutes? Check your spam folder.</p>
        <LinkButton href="/sign-in" variant="secondary" className="w-full">
          Back to sign in
        </LinkButton>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" }).catch(unreachable);
    setBusy(false);
    if (!res.error) setSent(true);
    else setError(res.error.status === 0 ? res.error.message! : res.error.status === 429 ? TOO_MANY : res.error.status === 400 ? "Enter a valid email address." : "Something went wrong. Please try again.");
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {error ? <FormError>{error}</FormError> : null}
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email.trim()}>
        Send reset link
      </Button>
      <p className="text-center text-[13px] text-muted">
        <Link href="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"form" | "done" | "expired">(token && !params.get("error") ? "form" : "expired");
  const [error, setError] = useState<string | null>(null);

  if (state === "expired") {
    return (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink-soft">This reset link has expired or was already used.</p>
        <LinkButton href="/forgot-password" className="w-full">
          Get a new link
        </LinkButton>
      </div>
    );
  }
  if (state === "done") {
    return (
      <div role="status" className="space-y-4">
        <p className="text-[14px] leading-relaxed text-ink-soft">
          Your password is changed, and you’ve been signed out everywhere else.
        </p>
        <LinkButton href="/sign-in" className="w-full">
          Sign in
        </LinkButton>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    setBusy(true);
    setError(null);
    const res = await authClient.resetPassword({ newPassword: password, token: token! }).catch(unreachable);
    setBusy(false);
    if (!res.error) setState("done");
    else if (res.error.code === "INVALID_TOKEN") setState("expired");
    else setError(res.error.status === 429 ? TOO_MANY : res.error.message || "Something went wrong. Please try again.");
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-[12px] text-muted">At least 8 characters.</p>
      </div>
      {error ? <FormError>{error}</FormError> : null}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Save new password
      </Button>
    </form>
  );
}
