"use client";

import { createAuthClient } from "better-auth/react";

/** Browser auth client. Talks to /api/auth on the same origin. */
export const authClient = createAuthClient();
export const { useSession, signIn, signUp, signOut } = authClient;

/** The client rejects when the server can't be reached. Use as `.catch(unreachable)` to get its usual { error } shape. */
export const unreachable = () => ({
  data: null,
  error: { status: 0, code: "UNREACHABLE", message: "We couldn’t reach the server. Check your connection and try again." },
});
