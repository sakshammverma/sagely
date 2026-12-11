"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, FlaskConical, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { useUpgrade } from "@/components/app/upgrade";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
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
  const settings: GenerationSettings = brandDefault ? { ...rawSettings, style: "brand" } : rawSettings;
  const setSettings = (next: GenerationSettings) => {
    if (next.style !== settings.style) setStyleTouched(true);
    setRawSettings(next);
  };

  /* Steps */
  const analyze = useCallback(async (text: string, title: string | null) => {
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisIsSample(false);
    const res = await postJson<{ analysis: ContentAnalysis }>("/api/analyze", { transcript: text, title });
    setAnalyzing(false);
    if (res.ok) setAnalysis(res.analysis);
    else setAnalysisError(res.error);
  }, []);

  const extract = useCallback(
    async (url: string) => {
      setExtracting(true);
      setExtractError(null);
      setResult(null);
      setAnalysis(null);
      setAnalysisError(null);
      setCreationId(null);
      const res = await postJson<ExtractOk>("/api/extract", { url });
      setExtracting(false);
      if (!res.ok) {
        setExtractError(res.error);
        setSource((s) => ({ ...s, url }));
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
    [analyze],
  );

  const loadSample = useCallback((key: string) => {
    const s = getSample(key);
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
    setAnalysisError(null);
    setResult(s.result);
    setMeta({ ...EMPTY_META, isSample: true });
    setCreationId(null);
    setGenError(null);
    setExtractError(null);
  }, []);

  const loadCreation = useCallback((c: SavedCreation) => {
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
    setMeta({ ...EMPTY_META, personalizedBrand: Boolean(c.profileId), personalizedPerformance: c.usedPerformance });
    setCreationId(c.id);
  }, []);

  // Boot from query params once the local workspace is available.
  useEffect(() => {
    if (!hydrated || booted.current) return;
    // Deferred one tick: this syncs React state from external inputs (URL + local storage).
    const t = setTimeout(() => {
      booted.current = true;
      if (sampleKey) loadSample(sampleKey);
      else if (fromId) {
        const c = workspace.get().creations.find((x) => x.id === fromId);
        if (c) loadCreation(c);
      } else if (initialUrl) extract(initialUrl);
    }, 0);
    return () => clearTimeout(t);
  }, [hydrated, sampleKey, fromId, initialUrl, loadSample, loadCreation, extract]);

  const reset = () => {
    setSource(EMPTY_SOURCE);
    setTranscript("");
    setAnalysis(null);
    setAnalysisError(null);
    setResult(null);
    setMeta(EMPTY_META);
    setCreationId(null);
    setGenError(null);
    setExtractError(null);
  };

  const manualTranscript = (text: string, title: string | null) => {
    setTranscript(text);
    setSource((s) => ({
      ...s,
      transcriptStatus: "manual",
      metadata: s.metadata ?? { title, author: null, thumbnailUrl: null, provider: "none" },
    }));
    analyze(text, title ?? source.metadata?.title ?? null);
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

    setGenerating(true);
    setGenError(null);
    if (window.innerWidth < 1024) outputsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    const title = source.metadata?.title ?? null;
    const res = await postJson<{ result: GenerationResult; personalized: { brand: boolean; performance: boolean } }>(
      "/api/generate",
      { transcript, title, analysis, settings: effective, brand, performance },
    );
    setGenerating(false);

    if (!res.ok) {
      setGenError(res.error);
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
    setCreationId(id);
    setResult(res.result);
    setMeta({
      isSample: false,
      personalizedBrand: res.personalized.brand,
      personalizedPerformance: res.personalized.performance,
      performanceSampleSize: performance?.sampleSize ?? 0,
    });
  };

  // Autosave inline edits (debounced).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEdit = (r: GenerationResult) => {
    setResult(r);
    if (!creationId || meta.isSample) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const existing = workspace.get().creations.find((c) => c.id === creationId);
      if (existing) workspace.saveCreation({ ...existing, result: r });
    }, 600);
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
            <span className="hidden text-[12.5px] text-muted sm:inline">Try a sample:</span>
            {SAMPLES.map((s) => (
              <Button key={s.key} variant="secondary" size="sm" onClick={() => loadSample(s.key)}>
                {s.kindLabel.split(" ")[0]}
              </Button>
            ))}
          </div>
        }
      />

      {aiOff ? (
        <div className="mb-6 flex flex-col gap-2 rounded-2xl border border-warn/25 bg-warn-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2.5 text-[13px] leading-snug text-ink-soft">
            <FlaskConical className="mt-0.5 size-4 shrink-0 text-warn" />
            <span>
              <span className="font-medium text-ink">AI generation isn’t configured on this deployment.</span> You can explore
              the pre-written samples. Add a free <code className="rounded bg-surface px-1 font-mono text-[12px]">GEMINI_API_KEY</code>{" "}
              on the server to generate real posts.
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
            <Button variant="secondary" size="sm" onClick={reset}>
              Use my own video
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] xl:gap-8">
        <div className="space-y-5">
          <SourcePanel
            source={source}
            transcript={transcript}
            extracting={extracting}
            error={extractError}
            onExtract={extract}
            onManualTranscript={manualTranscript}
            onReset={reset}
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
            ready={ready && !analyzing}
            generating={generating}
            remaining={hydrated ? Math.max(0, plan.generationsPerMonth - ws.usage.generations) : plan.generationsPerMonth}
            aiConfigured={caps ? caps.ai : null}
            hasResult={Boolean(result) && !meta.isSample}
            onGenerate={generate}
          />
          <p className="px-1 text-[12px] leading-relaxed text-faint">
            Drafts are saved on this device. <Link href="/app/library" className="underline-offset-2 hover:underline">Open library</Link>
          </p>
        </div>

        <div ref={outputsRef} className="min-w-0 scroll-mt-20">
          {genError ? (
            <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-danger/20 bg-danger-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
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
          <OutputsPanel
            result={result}
            onChange={onEdit}
            meta={meta}
            generating={generating}
            creationId={creationId}
            profileId={meta.personalizedBrand ? (profile?.id ?? null) : null}
            settings={settings}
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
