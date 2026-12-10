import "server-only";
import type { ApiErrorBody, ApiErrorCode } from "@/lib/types";

const STATUS: Record<ApiErrorCode, number> = {
  invalid_url: 400,
  invalid_request: 400,
  unsupported_platform: 422,
  not_found: 404,
  private_or_restricted: 403,
  not_configured: 503,
  upstream_error: 502,
  rate_limited: 429,
  refused: 422,
  unauthorized: 401,
  forbidden: 403,
  conflict: 409,
};

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(code: ApiErrorCode, message: string) {
  const body: { ok: false; error: ApiErrorBody } = { ok: false, error: { code, message } };
  return Response.json(body, { status: STATUS[code] });
}

/** Wraps a route handler body; converts thrown ApiErrors into JSON responses. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) return errorResponse(err.code, err.message);
    console.error("[api] unexpected error", err);
    return errorResponse("upstream_error", "Something went wrong on our side. Please try again.");
  }
}

/** Parse a JSON body and validate with a zod schema. */
export async function readJson<T>(req: Request, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError("invalid_request", "Request body must be valid JSON.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ApiError("invalid_request", "Some fields are missing or invalid.");
  return parsed.data;
}
