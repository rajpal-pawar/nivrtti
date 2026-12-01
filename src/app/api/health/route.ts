import { publicAiStatus } from "../../../server/ai/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    {
      status: "ok",
      service: "nivrtti",
      dataset: "synthetic-v1",
      ai: publicAiStatus(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
