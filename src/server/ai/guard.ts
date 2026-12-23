import "server-only";
import { getSessionUser } from "../auth";
import { anonymousKey } from "../client-ip";
import { limit } from "../rate-limit";

/**
 * Server-side usage limits for everything that spends AI quota. The monthly
 * plan meter in the UI is informational; these limits are what stops one
 * visitor (or a script) from using up the whole deployment's free quota.
 */
const HOUR = 3600;
const DAY = 24 * HOUR;

type Budget = { user: { hour: number; day: number }; anon: { hour: number; day: number } };

const BUDGETS = {
  /** analyze, generate, hooks, insights, Brand DNA. One repurpose uses 2 calls. */
  text: { user: { hour: 60, day: 200 }, anon: { hour: 15, day: 30 } },
  /** YouTube links transcribed by the server. */
  video: { user: { hour: 10, day: 25 }, anon: { hour: 3, day: 5 } },
  /** 90-second audio chunks; a one-hour recording is about 40. */
  audio: { user: { hour: 90, day: 160 }, anon: { hour: 15, day: 30 } },
  /** Link lookups and web-page imports (no AI, but they make outbound requests). */
  fetch: { user: { hour: 120, day: 600 }, anon: { hour: 30, day: 100 } },
} satisfies Record<string, Budget>;

export async function guardUsage(req: Request, kind: keyof typeof BUDGETS): Promise<void> {
  const user = await getSessionUser();
  const budget = user ? BUDGETS[kind].user : BUDGETS[kind].anon;
  const who = user ? `u:${user.id}` : `a:${anonymousKey(req.headers)}`;
  const more = user ? "" : " Sign in for a higher limit.";
  await limit(`ai:${kind}:h:${who}`, budget.hour, HOUR, `You’ve reached the hourly limit for this. Try again in a little while.${more}`);
  await limit(`ai:${kind}:d:${who}`, budget.day, DAY, `You’ve reached today’s limit for this. It resets within 24 hours.${more}`);
}
