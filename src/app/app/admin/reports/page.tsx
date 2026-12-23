import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/server/auth";
import { isAdmin } from "@/server/room/moderation";
import { ReportsQueue } from "@/components/admin/reports-queue";

export const metadata: Metadata = { title: "Reports", robots: { index: false } };

/** Moderation queue — 404 for anyone not listed in ADMIN_EMAILS. */
export default async function AdminReportsPage() {
  const user = await getSessionUser();
  if (!isAdmin(user)) notFound();
  return <ReportsQueue />;
}
