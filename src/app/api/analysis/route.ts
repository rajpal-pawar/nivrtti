import { z } from "zod";
import { ASSISTANT_FOCUSES } from "../../../domain/reasoning";
import { assist } from "../../../server/assistant";
import { jsonError, verifySameOrigin } from "../../../server/http";

export const runtime = "nodejs";
export const maxDuration = 15;

const input = z.strictObject({
  clusterId: z.string().regex(/^NV-\d{1,6}$/),
  focus: z.enum(ASSISTANT_FOCUSES).optional(),
});

export async function POST(req: Request) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return jsonError(415, "Expected JSON");
  }
  if (Number(req.headers.get("content-length")) > 384) {
    return jsonError(413, "Request too large");
  }

  const reader = req.body?.getReader();
  if (!reader) return jsonError(400, "Missing request");

  let payload = "";
  try {
    let size = 0;
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 384) {
        await reader.cancel();
        return jsonError(413, "Request too large");
      }
      payload += decoder.decode(value, { stream: true });
    }

    const parsed = input.safeParse(JSON.parse(payload + decoder.decode()));
    if (!parsed.success) {
      return jsonError(400, "Supply only a synthetic cluster ID");
    }
    const result = await assist(parsed.data.clusterId, {
      focus: parsed.data.focus,
    });
    return result
      ? Response.json(result, { headers: { "Cache-Control": "no-store" } })
      : jsonError(404, "Unknown synthetic cluster");
  } catch {
    return jsonError(400, "Invalid request");
  } finally {
    reader.releaseLock();
  }
}
