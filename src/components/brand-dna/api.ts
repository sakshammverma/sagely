"use client";

import type { BrandContext } from "@/lib/brand-context";
import type { ApiErrorBody, BrandDNA } from "@/lib/types";

export class ClientApiError extends Error {
  constructor(
    public code: ApiErrorBody["code"] | "network",
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ClientApiError("network", "You appear to be offline. Check your connection and try again.");
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // fall through
  }
  const body = data as { ok?: boolean; error?: ApiErrorBody } | null;
  if (!res.ok || !body || body.ok === false) {
    const err = body?.error;
    throw new ClientApiError(err?.code ?? "upstream_error", err?.message ?? `Request failed (${res.status}).`);
  }
  return data as T;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export type ImportedSample = { text: string; sourceLabel: string };
export type ImportResponse = { samples: ImportedSample[]; note?: string };

export function importFromFile(file: File) {
  const form = new FormData();
  form.append("file", file);
  return call<ImportResponse>("/api/brand-dna/import", { method: "POST", body: form });
}

export function importFromUrl(url: string) {
  return call<ImportResponse>("/api/brand-dna/import", json({ url }));
}

export function analyzeDNA(input: {
  samples: string[];
  previousDNA?: BrandDNA;
  notes?: string;
  feedback?: { liked: string[]; disliked: string[] };
}) {
  return call<{ dna: BrandDNA }>("/api/brand-dna/analyze", json(input));
}

export function testMyVoice(input: { topic: string; platform: "linkedin" | "x"; brand: BrandContext }) {
  return call<{ generic: string; personalized: string }>("/api/brand-dna/test", json(input));
}

/** Split pasted text into posts on lines containing only --- (or ***, ===). */
export function splitPasted(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/^\s*(?:-{3,}|\*{3,}|={3,})\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}
