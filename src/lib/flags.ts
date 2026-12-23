/**
 * Build-time feature flags, safe to read from client and server code.
 *
 * The Room only opens with a real age-verification provider, so production
 * builds leave it out of the navigation, tour and marketing copy unless
 * NEXT_PUBLIC_ROOM_ENABLED=1. This only controls visibility: the server
 * refuses entry without verification either way (src/server/room/age.ts).
 */
export const ROOM_ENABLED =
  process.env.NEXT_PUBLIC_ROOM_ENABLED === "1" ||
  (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ROOM_ENABLED !== "0");
