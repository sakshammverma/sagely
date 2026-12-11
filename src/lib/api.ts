"use client";

import type { ApiErrorBody } from "./types";

export type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: ApiErrorBody };

/** Call an internal API route with a JSON body. Never throws — network failures become errors. */
export async function requestJson<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: "no-store",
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

/** POST JSON to an internal API route. Never throws. */
export function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<ApiResult<T>> {
  return requestJson<T>("POST", path, body, signal);
}

export function getJson<T>(path: string, signal?: AbortSignal): Promise<ApiResult<T>> {
  return requestJson<T>("GET", path, undefined, signal);
}

/** Upload a file (multipart). Never throws. */
export async function uploadFile<T>(path: string, form: FormData): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { method: "POST", body: form });
    const data = (await res.json().catch(() => null)) as ApiResult<T> | null;
    return data ?? { ok: false, error: { code: "upstream_error", message: `Upload failed (${res.status}).` } };
  } catch {
    return { ok: false, error: { code: "upstream_error", message: "Network error during upload." } };
  }
}
