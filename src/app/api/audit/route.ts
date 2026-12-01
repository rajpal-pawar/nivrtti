import { listAuditEntries } from "../../../server/ai/audit";
import { publicAiStatus } from "../../../server/ai/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    {
      ai: publicAiStatus(),
      entries: listAuditEntries(40),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
