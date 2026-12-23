import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/password-forms";

// The address holds a one-time token, so never send it on as a referrer.
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password" intro="You’ll use it the next time you sign in.">
      <ResetPasswordForm />
    </AuthCard>
  );
}
