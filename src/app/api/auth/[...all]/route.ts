import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";
import { getDb } from "@/server/db";

/** Better Auth endpoints (sign-up, sign-in, sign-out, session…). */
async function handler(req: Request) {
  await getDb(); // ensure migrations ran before auth touches tables
  const h = toNextJsHandler(getAuth());
  return req.method === "POST" ? h.POST(req) : h.GET(req);
}

export { handler as GET, handler as POST };
