import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z from "zod/v4";
import { AI_MODEL, isAIConfigured } from "../config";
import { ApiError } from "../http";

/**
 * Thin provider boundary around Claude. Every AI feature calls
 * `generateStructured()` with a zod schema and gets typed data back, so the
 * provider can be swapped without touching route handlers.
 */

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

export type Effort = "low" | "medium" | "high";

export type StructuredRequest<S extends z.ZodType> = {
  schema: S;
  system: string;
  /** User-turn content: plain text, or content blocks (e.g. a PDF document). */
  content: string | Anthropic.Beta.BetaContentBlockParam[];
  effort?: Effort;
  maxTokens?: number;
  /** Label for cost/usage logs. */
  task: string;
};

export async function generateStructured<S extends z.ZodType>(req: StructuredRequest<S>): Promise<z.infer<S>> {
  if (!isAIConfigured()) {
    throw new ApiError(
      "not_configured",
      "AI generation isn’t configured on this deployment yet. Add ANTHROPIC_API_KEY to the server environment.",
    );
  }

  const started = Date.now();
  try {
    const response = await getClient().beta.messages.parse({
      model: AI_MODEL,
      max_tokens: req.maxTokens ?? 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system,
      output_config: { effort: req.effort ?? "medium", format: betaZodOutputFormat(req.schema) },
      messages: [{ role: "user", content: req.content }],
    });

    // Cost visibility: one structured log line per AI call.
    console.info(
      JSON.stringify({
        evt: "ai_call",
        task: req.task,
        model: response.model,
        ms: Date.now() - started,
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
        stop: response.stop_reason,
      }),
    );

    if (response.stop_reason === "refusal") {
      throw new ApiError("refused", "The AI declined to process this content. Try different source material.");
    }
    if (response.stop_reason === "max_tokens") {
      throw new ApiError("upstream_error", "The response was cut off. Try a shorter transcript or fewer variations.");
    }
    if (!response.parsed_output) {
      throw new ApiError("upstream_error", "The AI returned an unexpected format. Please try again.");
    }
    return response.parsed_output as z.infer<S>;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Anthropic.RateLimitError) {
      throw new ApiError("rate_limited", "We’re getting a lot of requests right now. Please retry in a minute.");
    }
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new ApiError("not_configured", "The AI provider rejected the server’s credentials. Check ANTHROPIC_API_KEY.");
    }
    if (err instanceof Anthropic.BadRequestError) {
      console.error("[ai] bad request", err.message);
      throw new ApiError("upstream_error", "The AI request was rejected. Please try again with different input.");
    }
    if (err instanceof Anthropic.APIConnectionError) {
      throw new ApiError("upstream_error", "Couldn’t reach the AI provider. Check your connection and retry.");
    }
    if (err instanceof Anthropic.APIError) {
      throw new ApiError("upstream_error", `AI provider error (${err.status ?? "unknown"}). Please retry.`);
    }
    throw err;
  }
}
