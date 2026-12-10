import { connection } from "next/server";
import { getCapabilities } from "@/server/config";

/** Which integrations are configured on this deployment (booleans only, never secrets). */
export async function GET() {
  await connection();
  return Response.json(getCapabilities());
}
