import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { SettingsView } from "@/components/dashboard/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <SettingsView />
      <Link
        href="/app/profile"
        className="mt-6 flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-soft transition hover:border-line-strong"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
          <ShieldCheck className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">Profile &amp; privacy</span>
          <span className="block text-[13px] text-muted">
            Public profile, who can find you, blocked accounts, and deleting your account.
          </span>
        </span>
        <ChevronRight className="size-4 text-muted" />
      </Link>
    </>
  );
}
