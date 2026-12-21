import { premiumMaintenanceAuthorized } from "@/lib/premium-maintenance-auth";
import { expireChannelAccessBatch, premiumChannelAccessEnabled } from "@/lib/premium-channel-access";
import { expirationFailureCode } from "@/lib/premium-expiration-errors";

export async function POST(request: Request) {
  if (!premiumChannelAccessEnabled()) return new Response(null, { status: 404 });
  if (!await premiumMaintenanceAuthorized(request.headers.get("authorization") ?? "")) return new Response(null, { status: 401 });
  try {
    const cursor = new URL(request.url).searchParams.get("cursor") ?? "0";
    const result = await expireChannelAccessBatch(cursor);
    return Response.json(result, { status: result.failed === 0 ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("premium_expiration_batch_failed", { code: expirationFailureCode(error) });
    return Response.json({ error: "Traitement différé" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
