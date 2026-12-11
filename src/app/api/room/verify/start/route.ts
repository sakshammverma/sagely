import { requireUser } from "@/server/auth";
import { ApiError, handle } from "@/server/http";
import { getAgeProvider, getAgeVerificationMode } from "@/server/room/age";
import { appUrl } from "@/server/config";

/** Start provider-based age verification (production path). */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    if (getAgeVerificationMode() !== "provider") {
      throw new ApiError("not_configured", "No age verification provider is configured on this deployment yet.");
    }
    const provider = getAgeProvider(); // throws not_configured until an adapter is installed
    const { redirectUrl } = await provider.start(user.id, `${appUrl(req)}/app/room`);
    return Response.json({ ok: true, redirectUrl });
  });
}
