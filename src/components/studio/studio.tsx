"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, FlaskConical, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useUpgrade } from "@/components/app/upgrade";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { postJson } from "@/lib/api";
import { buildBrandContext } from "@/lib/brand-context";
import { buildPerformanceContext } from "@/lib/intelligence";
import { DEFAULT_SETTINGS, STYLES } from "@/lib/options";
import { canUse, getPlan } from "@/lib/plans";
import { SAMPLES, getSample } from "@/lib/sample-content";
import { useActiveProfile, useHydrated, useWorkspace, workspace } from "@/lib/store";
import type {
  ApiErrorBody,
  ContentAnalysis,
  ExtractResponse,
  GenerationResult,
  GenerationSettings,
  SavedCreation,
  WritingStyle,
} from "@/lib/types";
import { useCapabilities } from "@/lib/use-capabilities";
import { uid } from "@/lib/utils";
import { OutputsPanel, type OutputMeta } from "./outputs-panel";
import { SettingsPanel } from "./settings-panel";
import { SourcePanel, type SourceState } from "./source-panel";
import { UnderstandingPanel } from "./understanding-panel";

const EMPTY_SOURCE: SourceState = {
  url: "",
  detected: null,
  metadata: null,
  transcriptStatus: null,
  transcriptMessage: "",
  sampleKey: null,
};

const EMPTY_META: OutputMeta = {
  isSample: false,
  personalizedBrand: false,
  personalizedPerformance: false,
  performanceSampleSize: 0,
  settings: null,
};

export function Studio({
  initialUrl,
  sampleKey,
  fromId,
}: {
  initialUrl: string | null;
  sampleKey: string | null;
  fromId: string | null;
}) {
  const ws = useWorkspace();
  const hydrated = useHydrated();
  const caps = useCapabilities();
  const profile = useActiveProfile();
  const { open: openUpgrade } = useUpgrade();
  const toast = useToast();
  const plan = getPlan(ws.plan);

  const [source, setSource] = useState<SourceState>(EMPTY_SOURCE);
  const [transcript, setTranscript] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<ApiErrorBody | null>(null);

  const [analysis, setAnalysis] = useState<ContentAnalysis | null>(null);
  const [analysisIsSample, setAnalysisIsSample] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<ApiErrorBody | null>(null);

  const [rawSettings, setRawSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [meta, setMeta] = useState<OutputMeta>(EMPTY_META);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<ApiErrorBody | null>(null);
  const [creationId, setCreationId] = useState<string | null>(null);

  const outputsRef = useRef<HTMLDivElement>(null);
  const booted = useRef(false);
  const [draftMissing, setDraftMissing] = useState(false);

  // Bumped whenever the source changes, so a slow response for an earlier source is ignored.
  const version = useRef(0);
  const [sourceKey, setSourceKey] = useState(0);

  /* Personalisation context */
  const perfPosts = useMemo(
    () => ws.published.filter((p) => !profile || p.profileId === profile.id || p.profileId === null),
    [ws.published, profile],
  );
  const perfContext = useMemo(() => buildPerformanceContext(perfPosts), [perfPosts]);
  const brandContext = useMemo(() => buildBrandContext(profile, ws.feedback), [profile, ws.feedback]);

  // "My Brand Voice" is the default whenever a DNA exists and the plan allows it,
  // until the user explicitly picks a style.
  const [styleTouched, setStyleTouched] = useState(false);
  const brandDefault = !styleTouched && Boolean(profile?.dna) && canUse(ws.plan, "brandVoiceGeneration");
  // Show what would really be used: a saved draft can ask for a style or count this plan doesn't include.
  const canUseStyle = (style: WritingStyle) =>
    style === "brand"
      ? Boolean(brandContext) && canUse(ws.plan, "brandVoiceGeneration")
      : !STYLES.find((s) => s.value === style)?.pro || canUse(ws.plan, "allStyles");
  const settings: GenerationSettings = {
    ...rawSettings,
    style: brandDefault ? "brand" : canUseStyle(rawSettings.style) ? rawSettings.style : "conversational",
    variations: Math.min(rawSettings.variations, plan.maxVariations),
  };
  const setSettings = (next: GenerationSettings) => {
    if (next.style !== settings.style) setStyleTouched(true);
    setRawSettings(next);
  };

  /* Autosave inline edits (debounced). */
  const pendingSave = useRef<{ id: string; result: GenerationResult; timer: ReturnType<typeof setTimeout> } | null>(null);
  const flushSave = useCallback(() => {
    const p = pendingSave.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendingSave.current = null;
    const existing = workspace.get().creations.find((c) => c.id === p.id);
    if (existing) workspace.saveCreation({ ...existing, result: p.result });
  }, []);
  const onEdit = (r: GenerationResult) => {
    setResult(r);
    if (!creationId || meta.isSample) return;
    if (pendingSave.current && pendingSave.current.id !== creationId) flushSave();
    if (pendingSave.current) clearTimeout(pendingSave.current.timer);
    pendingSave.current = { id: creationId, result: r, timer: setTimeout(flushSave, 600) };
  };
  useEffect(() => {
    window.addEventListener("pagehide", flushSave);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      flushSave();
      version.current += 1;
    };
  }, [flushSave]);

  /* Steps */
  /** Drops everything tied to the current source, including requests still in flight. */
  const beginSource = useCallback(() => {
    version.current += 1;
    booted.current = true;
    setSourceKey(version.current);
    setDraftMissing(false);
    setSource(EMPTY_SOURCE);
    setTranscript("");
    setExtracting(false);
    setExtractError(null);
    setAnalysis(null);
    setAnalysisIsSample(false);
    setAnalyzing(false);
    setAnalysisError(null);
    setResult(null);
    setMeta(EMPTY_META);
    setGenerating(false);
    setGenError(null);
    setCreationId(null);
  }, []);

  const analyze = useCallback(async (text: string, title: string | null) => {
    const v = version.current;
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisIsSample(false);
    const res = await postJson<{ analysis: ContentAnalysis }>("/api/analyze", { transcript: text, title });
    if (v !== version.current) return;
    setAnalyzing(false);
    if (res.ok) setAnalysis(res.analysis);
    else setAnalysisError(res.error);
  }, []);

  const extract = useCallback(
    async (url: string) => {
      beginSource();
      const v = version.current;
      setSource({ ...EMPTY_SOURCE, url });
      setExtracting(true);
      const res = await postJson<ExtractOk>("/api/extract", { url });
      if (v !== version.current) return;
      setExtracting(false);
      if (!res.ok) {
        setExtractError(res.error);
        return;
      }
      setSource({
        url,
        detected: res.source,
        metadata: res.metadata,
        transcriptStatus: res.transcript.status,
        transcriptMessage: res.transcript.message,
        sampleKey: null,
      });
      const text = res.transcript.text ?? "";
      setTranscript(text);
      if (text) analyze(text, res.metadata.title);
    },
    [analyze, beginSource],
  );

  const loadSample = useCallback(
    (key: string) => {
      const s = getSample(key);
      beginSource();
      setSource({
        url: s.url,
        detected: { platform: s.platform, kind: s.platform === "instagram" ? "reel" : "video", id: "sample", normalizedUrl: s.url, supported: true },
        metadata: { title: s.title, author: s.creator, thumbnailUrl: null, provider: "none" },
        transcriptStatus: "manual",
        transcriptMessage: "",
        sampleKey: s.key,
      });
      setTranscript(s.transcript);
      setAnalysis(s.analysis);
      setAnalysisIsSample(true);
      setResult(s.result);
      setMeta({ ...EMPTY_META, isSample: true });
    },
    [beginSource],
  );

  const loadCreation = useCallback(
    (c: SavedCreation) => {
      beginSource();
      setSource({
        url: c.sourceUrl ?? "",
        detected: c.sourceUrl
          ? { platform: c.sourcePlatform, kind: "video", id: "saved", normalizedUrl: c.sourceUrl, supported: true }
          : null,
        metadata: { title: c.title, author: null, thumbnailUrl: c.thumbnailUrl, provider: "none" },
        transcriptStatus: "manual",
        transcriptMessage: "",
        sampleKey: null,
      });
      setTranscript(c.transcript);
      setAnalysis(c.analysis);
      setRawSettings({ ...DEFAULT_SETTINGS, ...c.settings });
      setStyleTouched(true);
      setResult(c.result);
      setMeta({
        ...EMPTY_META,
        personalizedBrand: Boolean(c.profileId),
        personalizedPerformance: c.usedPerformance,
        settings: { ...DEFAULT_SETTINGS, ...c.settings },
      });
      setCreationId(c.id);
    },
    [beginSource],
  );

  // Boot from query params once the local workspace is available. A draft from another device
  // may only arrive with the first sync, so keep looking until something else is started.
  const savedDraft = fromId ? ws.creations.find((c) => c.id === fromId) : undefined;
  useEffect(() => {
    if (!hydrated || booted.current) return;
    // Deferred one tick: this syncs React state from external inputs (URL + local storage).
    const t = setTimeout(() => {
      if (sampleKey) loadSample(sampleKey);
      else if (fromId) {
        if (savedDraft) loadCreation(savedDraft);
        else setDraftMissing(true);
      } else if (initialUrl) extract(initialUrl);
      else booted.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, [hydrated, sampleKey, fromId, savedDraft, initialUrl, loadSample, loadCreation, extract]);

  const manualTranscript = (text: string, title: string | null) => {
    // Text pasted while a link is still being fetched replaces that link.
    const kept = source.detected ? source : EMPTY_SOURCE;
    beginSource();
    setTranscript(text);
    setSource({
      ...kept,
      transcriptStatus: "manual",
      metadata: kept.metadata ?? { title, author: null, thumbnailUrl: null, provider: "none" },
    });
    analyze(text, title ?? kept.metadata?.title ?? null);
  };

  /* Generation */
  const generate = async () => {
    if (workspace.remainingGenerations() <= 0) {
      openUpgrade(`You’ve used all ${plan.generationsPerMonth} repurposes this month. Upgrade for more.`);
      return;
    }
    // Never send settings the plan doesn't include.
    const effective: GenerationSettings = { ...settings, variations: Math.min(settings.variations, plan.maxVariations) };
    const styleMeta = STYLES.find((s) => s.value === effective.style);
    if (effective.style === "brand" && (!canUse(ws.plan, "brandVoiceGeneration") || !brandContext)) effective.style = "conversational";
    else if (styleMeta?.pro && effective.style !== "brand" && !canUse(ws.plan, "allStyles")) effective.style = "conversational";

    const brand = effective.style === "brand" ? brandContext : null;
    const performance =
      ws.preferences.usePerformanceInsights && canUse(ws.plan, "performanceGeneration") ? perfContext : null;

    const v = version.current;
    setGenerating(true);
    setGenError(null);
    if (window.innerWidth < 1280) outputsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    const title = source.metadata?.title ?? null;
    const res = await postJson<{ result: GenerationResult; personalized: { brand: boolean; performance: boolean } }>(
      "/api/generate",
      { transcript, title, analysis, settings: effective, brand, performance },
    );
    const current = v === version.current;
    if (current) setGenerating(false);

    if (!res.ok) {
      if (current) setGenError(res.error);
      return;
    }
    if (!res.result.linkedin.length && !res.result.x.length) {
      if (current) setGenError({ code: "upstream_error", message: "The AI didn’t return any posts this time. Please retry." });
      return;
    }

    workspace.recordGeneration();
    const now = new Date().toISOString();
    const id = uid("cr");
    const sample = source.sampleKey ? getSample(source.sampleKey) : null;
    const creation: SavedCreation = {
      id,
      createdAt: now,
      updatedAt: now,
      title: title ?? analysis?.mainTopic ?? transcript.slice(0, 60),
      sourceUrl: sample ? null : source.detected?.normalizedUrl || null,
      sourcePlatform: source.detected?.platform ?? "unknown",
      thumbnailUrl: source.metadata?.thumbnailUrl ?? null,
      transcript,
      analysis,
      settings: effective,
      result: res.result,
      tags: [],
      profileId: brand ? (profile?.id ?? null) : null,
      usedPerformance: res.personalized.performance,
    };
    workspace.saveCreation(creation);
    if (!current) {
      // The source changed or the page was left meanwhile: the work is kept, but not put on screen.
      toast("The posts you were generating are ready in your library", "info");
      return;
    }
    setCreationId(id);
    setResult(res.result);
    setMeta({
      isSample: false,
      personalizedBrand: res.personalized.brand,
      personalizedPerformance: res.personalized.performance,
      performanceSampleSize: performance?.sampleSize ?? 0,
      settings: effective,
    });
  };

  const ready = transcript.trim().length > 0;
  const aiOff = caps?.ai === false;

  return (
    <>
      <PageHeader
        title="Create"
        description="Turn one video into platform-native LinkedIn and X posts — in your voice."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-muted">Try a sample:</span>
            {SAMPLES.map((s) => {
              const label = s.kindLabel.split(" ")[0];
              return (
                <Button
                  key={s.key}
                  variant="secondary"
                  size="sm"
                  aria-label={`Try the ${label} sample`}
                  onClick={() => loadSample(s.key)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        }
      />

      {draftMissing ? (
        <div role="status" className="mb-6 rounded-2xl border border-line bg-surface p-4 text-[13px] leading-snug text-ink-soft shadow-soft">
          <span className="font-medium text-ink">We couldn’t find that draft on this device.</span> It may have been deleted, or
          saved on another device. <Link href="/app/library" className="font-medium text-primary underline underline-offset-2">Open library</Link>
        </div>
      ) : null}

      {aiOff ? (
        <div className="mb-6 flex flex-col gap-2 rounded-2xl border border-warn/25 bg-warn-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2.5 text-[13px] leading-snug text-ink-soft">
            <FlaskConical className="mt-0.5 size-4 shrink-0 text-warn" />
            <span>
              <span className="font-medium text-ink">AI generation isn’t available right now.</span> You can explore
              the pre-written samples in the meantime.
            </span>
          </p>
          <Badge tone="warn" className="self-start sm:self-auto">Preview mode</Badge>
        </div>
      ) : null}

      {meta.isSample ? (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-snug text-ink-soft">
            <span className="font-medium text-ink">You’re viewing a pre-written sample</span> from a fictional creator, so
            you can see the experience. Paste your own link to generate real posts
            {caps?.ai ? ", or generate from this sample’s transcript." : "."}
          </p>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="sm" onClick={beginSource}>
              Use my own video
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] xl:gap-8">
        <div className="space-y-5">
          <SourcePanel
            source={source}
            transcript={transcript}
            extracting={extracting}
            error={extractError}
            onExtract={extract}
            onManualTranscript={manualTranscript}
            onReset={beginSource}
          />
          {ready || analyzing ? (
            <UnderstandingPanel
              analysis={analysis}
              loading={analyzing}
              error={analysisError}
              isSample={analysisIsSample}
              onRetry={() => analyze(transcript, source.metadata?.title ?? null)}
            />
          ) : null}
          <SettingsPanel
            settings={settings}
            onChange={setSettings}
            plan={ws.plan}
            profile={profile}
            perfContext={perfContext}
            usePerf={ws.preferences.usePerformanceInsights}
            onUsePerf={workspace.setUsePerformanceInsights}
            ready={ready}
            waitingFor={extracting ? "Reading the video first…" : analyzing ? "Understanding your source first…" : null}
            generating={generating}
            remaining={hydrated ? Math.max(0, plan.generationsPerMonth - ws.usage.generations) : plan.generationsPerMonth}
            aiConfigured={caps ? caps.ai : null}
            hasResult={Boolean(result) && !meta.isSample}
            onGenerate={generate}
          />
          <p className="px-1 text-[12px] leading-relaxed text-faint">
            Drafts save automatically. AI can get facts wrong, so check before you publish. <Link href="/app/library" className="underline underline-offset-2 hover:text-ink">Open library</Link>
          </p>
        </div>

        <div ref={outputsRef} className="@container min-w-0 scroll-mt-20">
          {genError ? (
            <div role="alert" className="mb-4 flex flex-col gap-3 rounded-2xl border border-danger/20 bg-danger-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex gap-2.5 text-[13px] leading-snug text-danger">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {genError.message}
              </p>
              {genError.code !== "not_configured" ? (
                <Button size="sm" variant="secondary" leading={<RefreshCw className="size-3.5" />} onClick={generate}>
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
          <p role="status" className="sr-only">
            {generating ? "Writing your posts" : result && creationId ? "Your posts are ready" : ""}
          </p>
          <OutputsPanel
            key={sourceKey}
            result={result}
            onChange={onEdit}
            meta={meta}
            generating={generating}
            creationId={creationId}
            profileId={meta.personalizedBrand ? (profile?.id ?? null) : null}
            settings={meta.settings ?? settings}
            analysis={analysis}
            sourceUrl={source.sampleKey ? null : source.detected?.normalizedUrl || null}
            brand={settings.style === "brand" && canUse(ws.plan, "brandVoiceGeneration") ? brandContext : null}
            performance={
              ws.preferences.usePerformanceInsights && canUse(ws.plan, "performanceGeneration") ? perfContext : null
            }
            plan={ws.plan}
            authorName={(hydrated && ws.profile.name) || profile?.linkedin?.name || "You"}
            aiConfigured={caps ? caps.ai : null}
            imageGenAvailable={Boolean(caps?.imageGeneration)}
          />
        </div>
      </div>
    </>
  );
}

type ExtractOk = Omit<Extract<ExtractResponse, { ok: true }>, "ok">;
