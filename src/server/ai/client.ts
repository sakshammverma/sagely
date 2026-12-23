import "server-only";
import type * as z from "zod/v4";
import { aiProviderOrder } from "../config";
import { ApiError } from "../http";
import { geminiAllowedHere } from "../region";
import { ProviderError, callProvider, expandTargets, type Effort, type ProviderTarget } from "./providers";

/**
 * Provider boundary for every AI feature. Callers pass a zod schema and get
 * typed data back. Behind it, free tiers are tried first (Gemini models, then
 * Groq / any OpenAI-compatible endpoint, then Claude if a key is set); when a
 * model hits its quota or fails, the next one takes over.
 */

export type { Effort };

export type StructuredRequest<S extends z.ZodType> = {
  schema: S;
  system: string;
  /** User-turn content (plain text). */
  content: string;
  effort?: Effort;
  maxTokens?: number;
  /** Label for usage logs. */
  task: string;
};

/** Models that recently hit a quota or failed are skipped until this time. */
const cooldownUntil = new Map<string, number>();
const DEFAULT_COOLDOWN_MS: Partial<Record<ProviderError["kind"], number>> = {
  rate_limited: 60_000,
  unavailable: 30_000,
  auth: 10 * 60_000,
};

const key = (t: ProviderTarget) => `${t.provider}:${t.model}`;

export async function generateStructured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  const configured = aiProviderOrder();
  const order = configured.includes("gemini") && !(await geminiAllowedHere()) ? configured.filter((p) => p !== "gemini") : configured;
  if (configured.length > 0 && order.length === 0) {
    throw new ApiError("not_configured", "AI generation isn’t available in your country yet.");
  }
  const targets = expandTargets(order);
  if (targets.length === 0) {
    throw new ApiError(
      "not_configured",
      "AI generation isn’t configured on this deployment yet. Please check back soon.",
    );
  }

  const now = Date.now();
  const ready = targets.filter((t) => (cooldownUntil.get(key(t)) ?? 0) <= now);
  // If everything is cooling down, try them all anyway rather than failing instantly.
  const queue = ready.length ? ready : targets;
  const errors: ProviderError[] = [];

  for (const target of queue) {
    const started = Date.now();
    try {
      const result = await callProvider(target, {
        system: req.system,
        content: req.content,
        schema: req.schema,
        effort: req.effort ?? "medium",
        maxTokens: req.maxTokens ?? 16000,
      });
      const parsed = parseOutput(req.schema, result.output);
      cooldownUntil.delete(key(target));
      console.info(
        JSON.stringify({
          evt: "ai_call",
          task: req.task,
          provider: target.provider,
          model: result.model,
          ms: Date.now() - started,
          input_tokens: result.inputTokens,
          output_tokens: result.outputTokens,
          fallbacks: errors.length,
        }),
      );
      return parsed;
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      errors.push(err);
      const cooldown = err.retryAfterMs ?? DEFAULT_COOLDOWN_MS[err.kind];
      if (cooldown) cooldownUntil.set(key(target), Date.now() + cooldown);
      console.warn(
        JSON.stringify({ evt: "ai_fallback", task: req.task, provider: target.provider, model: target.model, kind: err.kind, msg: err.message }),
      );
    }
  }

  throw toApiError(errors);
}

function parseOutput<S extends z.ZodType>(schema: S, output: unknown): z.infer<S> {
  let value = output;
  if (typeof output === "string") {
    const text = output.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    try {
      value = JSON.parse(text);
    } catch {
      throw new ProviderError("bad_output", "response was not valid JSON");
    }
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ProviderError("bad_output", "response did not match the schema");
  return parsed.data;
}

function toApiError(errors: ProviderError[]): ApiError {
  const kinds = new Set(errors.map((e) => e.kind));
  if (kinds.size === 1 && kinds.has("rate_limited")) {
    return new ApiError(
      "rate_limited",
      "We’ve hit today’s AI capacity. Try again in a little while.",
    );
  }
  if (kinds.size === 1 && kinds.has("auth")) {
    return new ApiError("not_configured", "AI generation is temporarily unavailable. We’re on it.");
  }
  if (kinds.has("refused")) {
    return new ApiError("refused", "The AI declined to process this content. Try different source material.");
  }
  if (kinds.has("truncated")) {
    return new ApiError("upstream_error", "The response was cut off. Try a shorter transcript or fewer variations.");
  }
  if (kinds.has("bad_output")) {
    return new ApiError("upstream_error", "The AI returned an unexpected format. Please try again.");
  }
  if (kinds.has("rate_limited")) {
    return new ApiError("rate_limited", "The AI is busy right now. Please retry in a minute.");
  }
  return new ApiError("upstream_error", "Couldn’t reach the AI provider. Check your connection and retry.");
}
