import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import {
  AI_MODEL,
  COMPAT_API_KEY,
  COMPAT_BASE_URL,
  COMPAT_MODEL,
  GEMINI_API_KEY,
  GEMINI_MODELS,
  GROQ_API_KEY,
  GROQ_MODEL,
  type AIProviderId,
} from "../config";

/**
 * Text-generation providers. Each one takes the same request (system prompt,
 * plain-text user turn, zod schema) and returns raw JSON text plus usage, or
 * throws a ProviderError that tells the caller whether to try the next one.
 */

export type Effort = "low" | "medium" | "high";

export type ProviderRequest = {
  system: string;
  content: string;
  schema: z.ZodType;
  effort: Effort;
  maxTokens: number;
};

export type ProviderResult = {
  /** Already-parsed output (Anthropic) or JSON text to parse. */
  output: unknown;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
};

export type ProviderErrorKind =
  | "rate_limited" // quota / 429: try the next model or provider
  | "auth" // bad or missing key
  | "unavailable" // model not found, overloaded, network, timeout
  | "refused" // safety block or refusal
  | "truncated" // ran out of output tokens
  | "bad_output"; // not valid JSON for the schema

export class ProviderError extends Error {
  constructor(
    public kind: ProviderErrorKind,
    message: string,
    /** How long to skip this model before trying it again. */
    public retryAfterMs?: number,
  ) {
    super(message);
  }
}

export type ProviderTarget = { provider: AIProviderId; model: string };

/** Every (provider, model) pair to try, in order. */
export function expandTargets(order: AIProviderId[]): ProviderTarget[] {
  return order.flatMap((provider): ProviderTarget[] => {
    switch (provider) {
      case "gemini":
        return GEMINI_MODELS.map((model) => ({ provider, model }));
      case "groq":
        return [{ provider, model: GROQ_MODEL }];
      case "compat":
        return [{ provider, model: COMPAT_MODEL }];
      case "anthropic":
        return [{ provider, model: AI_MODEL }];
    }
  });
}

export function callProvider(target: ProviderTarget, req: ProviderRequest): Promise<ProviderResult> {
  switch (target.provider) {
    case "gemini":
      return callGemini(target.model, req);
    case "groq":
      return callOpenAICompatible("https://api.groq.com/openai/v1", GROQ_API_KEY, target.model, req);
    case "compat":
      return callOpenAICompatible(COMPAT_BASE_URL, COMPAT_API_KEY, target.model, req);
    case "anthropic":
      return callAnthropic(target.model, req);
  }
}

/* ── Shared helpers ──────────────────────────────────────────────── */

const REQUEST_TIMEOUT_MS = 240_000;

/** JSON Schema keywords every provider here understands; length/pattern limits are enforced by zod afterwards. */
const KEEP = new Set([
  "type",
  "properties",
  "required",
  "items",
  "enum",
  "const",
  "description",
  "title",
  "anyOf",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "additionalProperties",
  "$ref",
  "$defs",
]);

function sanitizeSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeSchema);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (!KEEP.has(key)) continue;
    if (key === "properties" || key === "$defs") {
      out[key] = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, sanitizeSchema(v)]),
      );
    } else {
      out[key] = typeof value === "object" ? sanitizeSchema(value) : value;
    }
  }
  return out;
}

const schemaCache = new WeakMap<z.ZodType, unknown>();
function jsonSchemaFor(schema: z.ZodType): unknown {
  let s = schemaCache.get(schema);
  if (!s) {
    s = sanitizeSchema(z.toJSONSchema(schema, { unrepresentable: "any" }));
    schemaCache.set(schema, s);
  }
  return s;
}

/** Parses a Retry-After header (seconds) or a Gemini "12.5s" retryDelay. */
function retryAfter(res: Response, body?: unknown): number | undefined {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const details = (body as { error?: { details?: { retryDelay?: string }[] } })?.error?.details;
  const delay = details?.find((d) => d.retryDelay)?.retryDelay;
  const secs = delay ? parseFloat(delay) : NaN;
  return Number.isFinite(secs) ? secs * 1000 : undefined;
}

async function postJson(url: string, headers: Record<string, string>, body: unknown) {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    throw new ProviderError("unavailable", `network error: ${(err as Error).message}`);
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (json as { error?: { message?: string } })?.error?.message?.slice(0, 300) ?? `HTTP ${res.status}`;
    if (res.status === 429) throw new ProviderError("rate_limited", message, retryAfter(res, json));
    if (res.status === 401 || res.status === 403) throw new ProviderError("auth", message);
    // 413 = request too large for this tier's per-minute token limit.
    if (res.status === 413) throw new ProviderError("rate_limited", message, 60_000);
    throw new ProviderError("unavailable", `HTTP ${res.status}: ${message}`);
  }
  return json;
}

/* ── Google Gemini (free tier via AI Studio key) ─────────────────── */

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  modelVersion?: string;
};

async function callGemini(model: string, req: ProviderRequest): Promise<ProviderResult> {
  const data = (await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    { "x-goog-api-key": GEMINI_API_KEY },
    {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ text: req.content }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchemaFor(req.schema),
        maxOutputTokens: req.maxTokens,
      },
    },
  )) as GeminiResponse;

  if (data.promptFeedback?.blockReason) throw new ProviderError("refused", `blocked: ${data.promptFeedback.blockReason}`);
  const candidate = data.candidates?.[0];
  const finish = candidate?.finishReason;
  if (finish === "MAX_TOKENS") throw new ProviderError("truncated", "max tokens");
  if (finish && !["STOP", "FINISH_REASON_UNSPECIFIED"].includes(finish)) {
    throw new ProviderError("refused", `finish reason ${finish}`);
  }
  const text = (candidate?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
  if (!text) throw new ProviderError("bad_output", "empty response");
  return {
    output: text,
    model: data.modelVersion ?? model,
    inputTokens: data.usageMetadata?.promptTokenCount ?? null,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
  };
}

/* ── OpenAI-compatible: Groq, Ollama, OpenRouter, LM Studio ─────── */

type ChatResponse = {
  model?: string;
  choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  req: ProviderRequest,
): Promise<ProviderResult> {
  const data = (await postJson(
    `${baseUrl}/chat/completions`,
    apiKey ? { authorization: `Bearer ${apiKey}` } : {},
    {
      model,
      messages: [
        {
          role: "system",
          content: `${req.system}\n\nRespond with a single JSON object that matches the required schema. No prose, no code fences.`,
        },
        { role: "user", content: req.content },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "output", schema: jsonSchemaFor(req.schema), strict: false },
      },
      // Free tiers cap tokens per minute, and the requested maximum counts against it.
      max_completion_tokens: Math.min(req.maxTokens, 8192),
      ...(model.includes("gpt-oss") ? { reasoning_effort: req.effort } : {}),
    },
  )) as ChatResponse;

  const choice = data.choices?.[0];
  if (choice?.message?.refusal) throw new ProviderError("refused", "model refused");
  if (choice?.finish_reason === "length") throw new ProviderError("truncated", "max tokens");
  if (choice?.finish_reason === "content_filter") throw new ProviderError("refused", "content filter");
  const text = choice?.message?.content ?? "";
  if (!text) throw new ProviderError("bad_output", "empty response");
  return {
    output: text,
    model: data.model ?? model,
    inputTokens: data.usage?.prompt_tokens ?? null,
    outputTokens: data.usage?.completion_tokens ?? null,
  };
}

/* ── Anthropic Claude (optional, paid) ──────────────────────────── */

let anthropic: Anthropic | null = null;

async function callAnthropic(model: string, req: ProviderRequest): Promise<ProviderResult> {
  anthropic ??= new Anthropic();
  try {
    const response = await anthropic.beta.messages.parse({
      model,
      max_tokens: req.maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system,
      output_config: { effort: req.effort, format: betaZodOutputFormat(req.schema) },
      messages: [{ role: "user", content: req.content }],
    });
    if (response.stop_reason === "refusal") throw new ProviderError("refused", "model refused");
    if (response.stop_reason === "max_tokens") throw new ProviderError("truncated", "max tokens");
    if (!response.parsed_output) throw new ProviderError("bad_output", "no parsed output");
    return {
      output: response.parsed_output,
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof Anthropic.RateLimitError) throw new ProviderError("rate_limited", err.message);
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new ProviderError("auth", err.message);
    }
    if (err instanceof Anthropic.APIError) throw new ProviderError("unavailable", `HTTP ${err.status}: ${err.message}`);
    if (err instanceof Anthropic.APIConnectionError) throw new ProviderError("unavailable", err.message);
    throw err;
  }
}
