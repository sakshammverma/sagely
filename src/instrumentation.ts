import type { Instrumentation } from "next";

/** Checks the production configuration once, when the server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { checkProductionEnv } = await import("./server/env-check");
  checkProductionEnv();
}

/** One structured log line per unhandled server error, so any log drain can alert on it. */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  console.error(
    JSON.stringify({
      evt: "server_error",
      msg: err instanceof Error ? err.message : String(err),
      digest: typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined,
      method: request.method,
      // Drop the query string: it can hold reset tokens or pasted links.
      path: request.path.split("?")[0],
      route: context.routePath,
    }),
  );
};
