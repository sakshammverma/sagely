"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertCircle, Check, Fingerprint, RefreshCw, Settings2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useUpgrade } from "@/components/app/upgrade";
import { canUse } from "@/lib/plans";
import { workspace, useWorkspace } from "@/lib/store";
import type { BrandProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { analyzeDNA, ClientApiError } from "./api";

const STAGES = [
  "Reading your posts",
  "Measuring rhythm & sentence length",
  "Mapping hooks and story patterns",
  "Profiling vocabulary",
  "Writing your Brand DNA",
];

const STAGE_MS = 4200;

type AnalysisState =
  | { status: "idle" }
  | { status: "running"; startedAt: number; refine: boolean }
  | { status: "error"; error: string; code?: string };

const IDLE: AnalysisState = { status: "idle" };

// Kept outside React, per profile: an analysis carries on when you switch profile or leave the page.
const analyses = new Map<string, AnalysisState>();
const listeners = new Set<() => void>();
let onScreen: string | null = null;

function setAnalysis(profileId: string, next: AnalysisState) {
  if (next.status === "idle") analyses.delete(profileId);
  else analyses.set(profileId, next);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Kicks off (re-)analysis and tracks it for this profile. */
export function useAnalyze(profileId: string) {
  const toast = useToast();
  const state = useSyncExternalStore(
    subscribe,
    () => analyses.get(profileId) ?? IDLE,
    () => IDLE,
  );

  useEffect(() => {
    onScreen = profileId;
    return () => {
      onScreen = null;
    };
  }, [profileId]);

  async function run() {
    if (analyses.get(profileId)?.status === "running") return;
    const ws = workspace.get();
    const profile = ws.brandProfiles.find((p) => p.id === profileId);
    if (!profile) return;
    setAnalysis(profileId, { status: "running", startedAt: Date.now(), refine: !!profile.dna });
    const mine = ws.feedback.filter((f) => f.profileId === profileId);
    let failure: { error: string; code?: string } | null = null;
    try {
      const { dna } = await analyzeDNA({
        samples: profile.samples.map((s) => s.text.slice(0, 5000)).slice(0, 100),
        previousDNA: profile.dna ?? undefined,
        notes: profile.notes || undefined,
        feedback: mine.length
          ? {
              liked: mine.filter((f) => f.rating === "up").slice(0, 20).map((f) => f.excerpt.slice(0, 600)),
              disliked: mine
                .filter((f) => f.rating === "down")
                .slice(0, 20)
                .map((f) => (f.reason ? `${f.excerpt} (reason: ${f.reason})` : f.excerpt).slice(0, 600)),
            }
          : undefined,
      });
      workspace.setDNA(profileId, dna);
    } catch (err) {
      const e = err instanceof ClientApiError ? err : null;
      failure = { error: e?.message ?? "Analysis failed. Please try again.", code: e?.code };
    }

    const now = workspace.get().brandProfiles;
    const current = now.find((p) => p.id === profileId);
    // Deleted (or signed out) while the analysis ran.
    if (!current) return setAnalysis(profileId, IDLE);
    const whose = now.length > 1 ? ` for “${current.name}”` : "";
    if (failure) {
      setAnalysis(profileId, { status: "error", ...failure });
      if (onScreen !== profileId) toast(`Brand DNA analysis${whose} didn’t finish. Open Brand DNA to try again.`, "error");
      return;
    }
    setAnalysis(profileId, IDLE);
    toast(profile.dna ? `Brand DNA refined${whose}` : `Your Brand DNA${whose} is ready`);
  }

  return { state, run };
}

const stageAt = (startedAt: number) => Math.min(STAGES.length - 1, Math.floor((Date.now() - startedAt) / STAGE_MS));

export function AnalyzingCard({ startedAt, refine }: { startedAt: number; refine: boolean }) {
  const [stage, setStage] = useState(() => stageAt(startedAt));
  useEffect(() => {
    const t = setInterval(() => setStage(stageAt(startedAt)), 600);
    return () => clearInterval(t);
  }, [startedAt]);
  return (
    <Card className="relative overflow-hidden p-8 sm:p-10">
      <div className="paper absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto flex max-w-md flex-col items-center text-center">
        <div className="relative mb-6 grid size-20 place-items-center">
          <span className="absolute inset-0 animate-[spin_6s_linear_infinite] rounded-full border border-dashed border-sage/60" />
          <span className="absolute inset-2 animate-breathe rounded-full bg-accent" />
          <Fingerprint className="relative size-8 text-primary" />
        </div>
        <div role="status">
          <h2 className="font-display text-[28px] leading-tight">{refine ? "Refining your Brand DNA…" : "Learning how you write…"}</h2>
          <p className="mt-1.5 text-[13px] text-muted">
            This usually takes 20–40 seconds. You can use the rest of Sagely meanwhile, just keep this tab open.
          </p>
        </div>
        <ol className="mt-6 w-full space-y-2.5 text-left">
          {STAGES.map((s, i) => (
            <li
              key={s}
              aria-current={i === stage ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 text-[13px] transition-all duration-500",
                i < stage ? "text-ink-soft" : i === stage ? "font-medium text-ink" : "text-faint",
              )}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border transition-all duration-500",
                  i < stage
                    ? "border-primary bg-primary text-surface"
                    : i === stage
                      ? "border-primary"
                      : "border-line-strong",
                )}
              >
                {i < stage ? (
                  <Check className="size-3" />
                ) : i === stage ? (
                  <span className="size-1.5 animate-breathe rounded-full bg-primary" />
                ) : null}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}

export function AnalyzeError({ message, code, onRetry }: { message: string; code?: string; onRetry: () => void }) {
  const notConfigured = code === "not_configured";
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-danger/20 bg-danger-soft/50 p-4 sm:flex-row sm:items-center">
      <AlertCircle className="size-5 shrink-0 text-danger" />
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-ink">
          {notConfigured ? "AI analysis isn’t switched on for this deployment" : "We couldn’t analyse your writing"}
        </p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
          {notConfigured
            ? "Your samples are saved. Once the server has an AI key configured, analysis will work right away — nothing is lost."
            : message}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {notConfigured ? (
          <Link href="/app/settings" className="inline-flex h-8 items-center text-[12.5px] font-medium text-primary hover:underline">
            <Settings2 className="mr-1 size-3.5" /> Setup status
          </Link>
        ) : null}
        <Button size="sm" variant="secondary" onClick={onRetry} leading={<RefreshCw className="size-3.5" />}>
          Retry
        </Button>
      </div>
    </div>
  );
}

/** The call-to-action strip shown above the dashboard / during onboarding. */
export function AnalyzeCallout({
  profile,
  onAnalyze,
}: {
  profile: BrandProfile;
  onAnalyze: () => void;
}) {
  const ws = useWorkspace();
  const { open } = useUpgrade();
  const count = profile.samples.length;
  const needed = Math.max(0, 3 - count);
  const pro = canUse(ws.plan, "persistentDNA");
  const isRefine = !!profile.dna;
  const newSamples = Math.max(0, count - profile.samplesAtAnalysis);
  const newFeedback = ws.feedback.filter(
    (f) => f.profileId === profile.id && profile.dnaUpdatedAt && f.createdAt > profile.dnaUpdatedAt,
  ).length;

  if (isRefine && newSamples === 0 && newFeedback === 0) return null;

  return (
    <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-primary/15 bg-primary p-5 text-[#f5f1e8] shadow-lift sm:flex-row sm:items-center sm:p-6">
      <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10">
        <Fingerprint className="size-5 text-accent" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">
          {isRefine
            ? `${newSamples ? `${newSamples} new sample${newSamples === 1 ? "" : "s"}` : ""}${newSamples && newFeedback ? " and " : ""}${newFeedback ? `${newFeedback} feedback rating${newFeedback === 1 ? "" : "s"}` : ""} since your last analysis`
            : needed > 0
              ? `Add ${needed} more sample${needed === 1 ? "" : "s"} to analyse your voice`
              : "Ready to analyse your writing"}
        </p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#f5f1e8]/80">
          {isRefine && needed > 0
            ? `An analysis needs at least 3 samples. Add ${needed} more to refine your Brand DNA.`
            : isRefine
              ? "Refine your Brand DNA so new posts reflect how your writing has evolved."
              : "We’ll study your hooks, rhythm, vocabulary and structure. Nothing is published or shared."}
        </p>
      </div>
      <Button
        variant="secondary"
        className="border-transparent bg-[#f5f1e8] text-primary-deep hover:bg-white"
        disabled={needed > 0}
        onClick={() => {
          if (isRefine && !pro) {
            open("Refining your Brand DNA as you add samples and feedback is part of Pro.");
            return;
          }
          onAnalyze();
        }}
        leading={isRefine ? <RefreshCw className="size-4" /> : <Fingerprint className="size-4" />}
      >
        {isRefine ? "Refine Brand DNA" : "Analyse my writing"}
      </Button>
    </div>
  );
}
