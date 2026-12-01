import { z } from "zod";
import { assist } from "../../../server/assistant";
const input = z.strictObject({ clusterId: z.string().regex(/^NV-\d{4}$/) });
export async function POST(req: Request) {
  const fail = (status: number, error: string) =>
    Response.json({ error }, { status });
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const caller = new URL(origin);
      if (
        !["https:", "http:"].includes(caller.protocol) ||
        (caller.origin !== new URL(req.url).origin &&
          caller.host !== req.headers.get("host"))
      )
        return fail(403, "Cross-origin request");
    } catch {
      return fail(403, "Invalid origin");
    }
  }
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail(415, "Expected JSON");
  if (Number(req.headers.get("content-length")) > 256)
    return fail(413, "Request too large");
  const reader = req.body?.getReader();
  if (!reader) return fail(400, "Missing request");
  let payload = "";
  try {
    let size = 0;
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 256) {
        await reader.cancel();
        return fail(413, "Request too large");
      }
      payload += decoder.decode(value, { stream: true });
    }
    const parsed = input.safeParse(JSON.parse(payload + decoder.decode()));
    if (!parsed.success) return fail(400, "Supply only a synthetic cluster ID");
    const result = await assist(parsed.data.clusterId);
    return result
      ? Response.json(result, { headers: { "Cache-Control": "no-store" } })
      : fail(404, "Unknown synthetic cluster");
  } catch {
    return fail(400, "Invalid request");
  } finally {
    reader.releaseLock();
  }
}
