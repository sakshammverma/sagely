import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { after, connection } from "next/server";
import { dbHandle, getDb, schema } from "./db";
import { emailEnabled, sendActionEmail } from "./email";
import { ApiError } from "./http";
import { ensureProfile } from "./social/profile-bootstrap";

/**
 * Authentication (Better Auth): email + password, database sessions in
 * httpOnly cookies, built-in rate limiting on auth endpoints.
 * Mounted at /api/auth/[...all]. Requires BETTER_AUTH_SECRET in production.
 */

function build(db: ReturnType<typeof dbHandle>["db"]) {
  return betterAuth({
    appName: "Sagely",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.APP_URL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
        rateLimit: schema.rateLimit,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      revokeSessionsOnPasswordReset: true,
      // Sent after the response, so timing doesn't reveal whether an account exists.
      ...(emailEnabled()
        ? {
            sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
              after(() =>
                sendActionEmail({
                  to: user.email,
                  subject: "Reset your Sagely password",
                  heading: "Reset your password",
                  body: "Someone asked to reset the password for this Sagely account. Choose a new one with the button below. The link works for one hour.",
                  cta: "Choose a new password",
                  url,
                  footer: "If this wasn’t you, ignore this email. Your password stays the same.",
                }),
              );
            },
          }
        : {}),
    },
    ...(emailEnabled()
      ? {
          emailVerification: {
            sendOnSignUp: true,
            expiresIn: 60 * 60 * 24,
            sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => {
              after(() =>
                sendActionEmail({
                  to: user.email,
                  subject: "Confirm your email for Sagely",
                  heading: "Confirm your email",
                  body: "Welcome to Sagely. Confirm this address so you can recover your account if you ever forget your password. The link works for 24 hours.",
                  cta: "Confirm email",
                  url,
                  footer: "If you didn’t create a Sagely account, you can ignore this email.",
                }),
              );
            },
          },
        }
      : {}),
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 60 },
    databaseHooks: {
      user: {
        create: {
          // Every account gets a profile + privacy row (private-by-default collections).
          after: async (u) => {
            await ensureProfile({ id: u.id, name: u.name, email: u.email });
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof build>;
const g = globalThis as unknown as { __sagelyAuth?: { auth: Auth; db: unknown } };

export function getAuth(): Auth {
  const { db } = dbHandle();
  // Rebuild if the DB handle was recreated (e.g. after a failed start-up).
  if (g.__sagelyAuth?.db !== db) g.__sagelyAuth = { auth: build(db), db };
  return g.__sagelyAuth.auth;
}

export type SessionUser = { id: string; name: string; email: string; emailVerified: boolean };

/** Current user or null. Safe to call from server components and route handlers. */
export async function getSessionUser(): Promise<SessionUser | null> {
  // Request-time only: session lookups read the clock and cookies, so never prerender them.
  await connection();
  await getDb();
  const s = await getAuth().api.getSession({ headers: await headers() });
  if (!s) return null;
  return { id: s.user.id, name: s.user.name, email: s.user.email, emailVerified: s.user.emailVerified };
}

/** For API routes: the current user or a 401. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new ApiError("unauthorized", "Please sign in to continue.");
  return u;
}
