"use client";

import type { ApiErrorBody } from "./types";

export type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: ApiErrorBody };

/** POST JSON to an internal API route. Never throws — network failures become errors. */
export async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const data = (await res.json().catch(() => null)) as ApiResult<T> | null;
    if (!data) {
      return { ok: false, error: { code: "upstream_error", message: `Unexpected response (${res.status}). Please retry.` } };
    }
    return data;
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      return { ok: false, error: { code: "upstream_error", message: "Request cancelled." } };
    }
    return {
      ok: false,
      error: { code: "upstream_error", message: "Network error — check your connection and try again." },
    };
  }
}
