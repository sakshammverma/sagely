"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { signIn, signUp, unreachable, useSession } from "@/lib/auth-client";
import { useCapabilities } from "@/lib/use-capabilities";
import { BRAND } from "@/lib/brand";

/** Only allow same-site relative return paths. */
export function safeNext(raw: string | null | undefined, fallback = "/app") {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const caps = useCapabilities();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in (an old tab, or "Upgrade" from the home page): carry on to where they were going.
  const signedIn = Boolean(useSession().data?.user);
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const missing =
      mode === "sign-up" && !name.trim() ? "Enter your name."
      : !email.trim() ? "Enter your email address."
      : !password ? "Enter your password."
      : mode === "sign-up" && password.length < 8 ? "Use at least 8 characters for your password."
      : null;
    if (missing) return setError(missing);
    setBusy(true);
    setError(null);
    const res =
      mode === "sign-up"
        ? await signUp.email({ name: name.trim(), email: email.trim(), password, callbackURL: "/app/settings" }).catch(unreachable)
        : await signIn.email({ email: email.trim(), password }).catch(unreachable);
    if (res.error) {
      setBusy(false);
      setError(friendly(res.error.message, res.error.status, mode));
      return;
    }
    router.replace(next);
    router.refresh();
  }

  const other = mode === "sign-in" ? "/sign-up" : "/sign-in";
  const otherHref = next !== "/app" ? `${other}?next=${encodeURIComponent(next)}` : other;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {mode === "sign-up" ? (
        <div className="space-y-1.5">
          <Label htmlFor="name">Name</Label>
          <Input id="name" autoComplete="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="password">Password</Label>
          {mode === "sign-in" && caps ? (
            caps.email ? (
              <Link href="/forgot-password" className="-my-1 py-1 text-[12.5px] font-medium text-primary underline-offset-4 hover:underline">
                Forgot password?
              </Link>
            ) : (
              <a
                href={`mailto:${BRAND.supportEmail}?subject=${encodeURIComponent("I can't sign in")}`}
                className="-my-1 py-1 text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
              >
                Can’t sign in?
              </a>
            )
          ) : null}
        </div>
        <Input
          id="password"
          type="password"
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {mode === "sign-up" ? <p className="text-[12px] text-muted">At least 8 characters.</p> : null}
      </div>
      {error ? (
        <p role="alert" className="rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        {mode === "sign-up" ? "Create account" : "Sign in"}
      </Button>
      <p className="text-center text-[13px] text-muted">
        {mode === "sign-up" ? "Already have an account?" : "New here?"}{" "}
        <Link href={otherHref} className="font-medium text-primary underline-offset-4 hover:underline">
          {mode === "sign-up" ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}

function friendly(message: string | undefined, status: number, mode: "sign-in" | "sign-up") {
  if (status === 429) return "Too many attempts. Wait a minute and try again.";
  const m = (message ?? "").toLowerCase();
  if (mode === "sign-in" && (status === 401 || m.includes("invalid"))) return "That email and password don’t match.";
  if (m.includes("already exists") || m.includes("already")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("password")) return message ?? "Check your password.";
  if (m.includes("email")) return "Enter a valid email address.";
  return message || "Something went wrong. Please try again.";
}
