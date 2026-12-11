"use client";

import { useEffect, useState } from "react";
import { Ban, Check, ShieldAlert, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/interactive";
import { Badge, EmptyState, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { AdminReport } from "@/components/room/types";
import { getJson, requestJson } from "@/lib/api";
import { formatRelative } from "@/lib/utils";

export function ReportsQueue() {
  const toast = useToast();
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    getJson<{ reports: AdminReport[] }>(`/api/admin/reports?status=${status}`, ctrl.signal).then((r) => {
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setReports(r.reports);
        setError(null);
      } else setError(r.error.message);
    });
    return () => ctrl.abort();
  }, [status, tick]);

  async function resolve(r: AdminReport, action: "dismiss" | "suspend") {
    setBusy(r.id);
    const res = await requestJson("POST", `/api/admin/reports/${r.id}`, { action });
    setBusy(null);
    if (!res.ok) return toast(res.error.message, "error");
    toast(action === "suspend" ? "User suspended and report closed" : "Report dismissed");
    setTick((n) => n + 1);
  }

  async function unsuspend(userId: string) {
    setBusy(userId);
    const res = await requestJson("POST", `/api/admin/users/${userId}`, { suspended: false });
    setBusy(null);
    if (!res.ok) return toast(res.error.message, "error");
    toast("Suspension lifted");
    setTick((n) => n + 1);
  }

  return (
    <>
      <PageHeader
        eyebrow={<Badge tone="dark">Moderators only</Badge>}
        title="Reports"
        description="Review reports from members. Reporters are told a review happened, never the outcome."
        actions={
          <Segmented
            value={status}
            onChange={(v) => {
              setReports(null);
              setStatus(v);
            }}
            options={[
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
            ]}
          />
        }
      />
      {error ? <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-[14px] text-ink-soft">{error}</p> : null}
      {!reports && !error ? <Skeleton className="h-72 rounded-3xl" /> : null}
      {reports && !reports.length ? (
        <div className="rounded-3xl border border-line bg-surface">
          <EmptyState icon={<ShieldAlert className="size-5" />} title={status === "open" ? "No open reports" : "No closed reports"} />
        </div>
      ) : null}
      {reports?.length ? (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="rounded-3xl border border-line bg-surface p-5 shadow-soft">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="danger">{r.reason}</Badge>
                <Badge tone="outline">{r.targetType.replace("_", " ")}</Badge>
                {r.status !== "open" ? <Badge tone={r.status === "actioned" ? "warn" : "neutral"}>{r.status}</Badge> : null}
                {r.target.suspended ? <Badge tone="dark">suspended</Badge> : null}
                <span className="ml-auto text-[12px] text-faint">{formatRelative(r.createdAt)}</span>
              </div>
              <p className="mt-3 text-[14px] text-ink">
                <strong className="font-medium">{r.target.displayName ?? "Unknown"}</strong>{" "}
                <span className="text-muted">
                  {r.target.username ? `@${r.target.username} · ` : ""}
                  {r.target.email}
                </span>
              </p>
              {r.context ? <p className="mt-2 rounded-xl bg-canvas px-3.5 py-2.5 text-[13px] text-ink-soft">{r.context}</p> : null}
              {r.details ? <p className="mt-2 text-[13px] text-ink-soft">Reporter’s note: “{r.details}”</p> : null}
              <p className="mt-2 text-[12px] text-faint">Reported by {r.reporter.username ? `@${r.reporter.username}` : r.reporter.email}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {r.status === "open" && r.target.id ? (
                  <>
                    <Button size="sm" variant="secondary" loading={busy === r.id} leading={<Check className="size-4" />} onClick={() => resolve(r, "dismiss")}>
                      Dismiss
                    </Button>
                    <Button size="sm" variant="danger" disabled={busy === r.id} leading={<Ban className="size-4" />} onClick={() => resolve(r, "suspend")}>
                      Suspend user
                    </Button>
                  </>
                ) : null}
                {r.target.suspended && r.target.id ? (
                  <Button size="sm" variant="ghost" loading={busy === r.target.id} leading={<Undo2 className="size-4" />} onClick={() => r.target.id && unsuspend(r.target.id)}>
                    Lift suspension
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
