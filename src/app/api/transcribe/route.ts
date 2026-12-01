import { z } from "zod";
import {
  MAX_AUDIO_BYTES,
  transcribeAudio,
  TranscriptionHttpError,
} from "../../../server/transcribe";
import { jsonError, verifySameOrigin } from "../../../server/http";

export const runtime = "nodejs";
export const maxDuration = 15;

const languageSchema = z.enum(["auto", "en", "hi"]);

export async function POST(req: Request) {
  const originError = verifySameOrigin(req);
  if (originError) return originError;

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return jsonError(415, "Expected multipart audio form data.");
  }

  const contentLength = Number(req.headers.get("content-length"));
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_AUDIO_BYTES + 65_536
  ) {
    return jsonError(
      413,
      "Audio payload exceeds the 3 MiB demonstration limit.",
    );
  }

  try {
    const form = await req.formData();
    const consent = form.get("consent") === "true";
    const rawLang = form.get("language");
    const language =
      typeof rawLang === "string" && languageSchema.safeParse(rawLang).success
        ? (rawLang as "auto" | "en" | "hi")
        : "auto";
    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonError(400, "Attach an audio file before transcribing.");
    }

    const result = await transcribeAudio({ file, consent, language });
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof TranscriptionHttpError) {
      return jsonError(err.status, err.message);
    }
    return jsonError(400, "Invalid transcription request.");
  }
}
