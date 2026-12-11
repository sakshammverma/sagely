import { z } from "zod/v4";
import { requireUser } from "@/server/auth";
import { handle, readJson } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { deleteRoomData, saveProfile, setActive } from "@/server/room/room";
import { CATEGORY_KEYS } from "@/lib/feed-categories";

const gender = z.enum(["woman", "man", "nonbinary"]);
/** City name only: letters, spaces and basic punctuation. Digits are refused so addresses/coordinates can’t be entered. */
const city = z
  .string()
  .trim()
  .max(60)
  .regex(/^[\p{L}\p{M} .,'’-]*$/u, "City names only — no addresses or coordinates.");

const Profile = z.object({
  displayName: z.string().trim().min(1).max(40),
  photoMediaId: z.string().max(64).nullable(),
  intro: z.string().trim().max(500),
  interests: z.array(z.enum(CATEGORY_KEYS as [string, ...string[]])).max(6),
  hobbies: z.array(z.string().trim().min(1).max(30)).max(8),
  connectionTypes: z.array(z.enum(["friendship", "dating", "collaboration"])).min(1).max(3),
  gender: gender.nullable(),
  interestedIn: z.array(gender).max(3),
  city: city.nullable(),
  favoriteBookmarkIds: z.array(z.string().max(64)).max(6),
});

export async function PUT(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    await limit(`room-profile:${user.id}`, 60, 3600);
    const body = await readJson(req, Profile);
    await saveProfile(user.id, {
      ...body,
      interests: [...new Set(body.interests)],
      hobbies: [...new Set(body.hobbies.map((h) => h.toLowerCase()))],
      connectionTypes: [...new Set(body.connectionTypes)],
      interestedIn: body.connectionTypes.includes("dating") ? [...new Set(body.interestedIn)] : [],
      city: body.city ? body.city : null,
    });
    return Response.json({ ok: true });
  });
}

const Active = z.object({ active: z.boolean() });

/** Pause / resume. Paused profiles are hidden from discovery; matches and chats stay. */
export async function PATCH(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const { active } = await readJson(req, Active);
    await setActive(user.id, active);
    return Response.json({ ok: true, active });
  });
}

/** Delete all Room data (profile, likes, matches, conversations, Room photos). */
export async function DELETE() {
  return handle(async () => {
    const user = await requireUser();
    await deleteRoomData(user.id);
    return Response.json({ ok: true });
  });
}
