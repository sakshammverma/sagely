import Link from "next/link";
import { AuthCard } from "./auth-card";
import { AuthForm } from "./auth-form";

export function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signUp = mode === "sign-up";
  return (
    <AuthCard
      title={signUp ? "Create your account" : "Welcome back"}
      intro={
        signUp
          ? "Back up your drafts, save reels into collections and share your profile."
          : "Sign in to your drafts, collections and profile."
      }
      footer={
        signUp ? (
          <>
            By creating an account you confirm you’re 18 or older and agree to the{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
              Privacy Policy
            </Link>
            .
          </>
        ) : (
          "The studio also works without an account."
        )
      }
    >
      <AuthForm mode={mode} />
    </AuthCard>
  );
}
