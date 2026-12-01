import { redact } from "../domain/privacy";
import { resolveAiConfig } from "./ai/config";
import { ProcessRateLimiter } from "./ai/rateLimit";

const GROQ_STT_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // 3 MiB
const STT_TIMEOUT_MS = 12_000;
const sttLimiter = new ProcessRateLimiter(6, 2);

const ALLOWED_EXTENSIONS = new Set([
  "wav",
  "mp3",
  "webm",
  "ogg",
  "m4a",
  "mp4",
  "mpeg",
  "mpga",
  "flac",
]);

const ALLOWED_MIMES = new Set([
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/webm",
  "video/webm",
  "audio/ogg",
  "application/ogg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/flac",
  "audio/x-flac",
  "",
  "application/octet-stream",
]);

export function resetSttLimiterForTests(): void {
  sttLimiter.reset();
}

export function hasValidAudioSignature(bytes: Uint8Array, ext: string): boolean {
  if (bytes.length < 12) return false;
  const ascii = (start: number, len: number) =>
    String.fromCharCode(...bytes.slice(start, start + len));

  if (ext === "wav") {
    return ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE";
  }
  if (ext === "ogg") {
    return ascii(0, 4) === "OggS";
  }
  if (ext === "flac") {
    return ascii(0, 4) === "fLaC";
  }
  if (ext === "webm") {
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    );
  }
  if (ext === "mp4" || ext === "m4a") {
    return ascii(4, 4) === "ftyp";
  }
  if (ext === "mp3" || ext === "mpeg" || ext === "mpga") {
    const isId3 = ascii(0, 3) === "ID3";
    const isFrameSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    return isId3 || isFrameSync;
  }
  return false;
}

export class TranscriptionHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type TranscriptionResult = {
  text: string;
  redacted: boolean;
  provider: "Groq";
  model: string;
  language: "auto" | "en" | "hi";
  disclaimer: string;
};

export async function transcribeAudio(input: {
  file: File;
  consent: boolean;
  language?: "auto" | "en" | "hi";
}): Promise<TranscriptionResult> {
  if (!input.consent) {
    throw new TranscriptionHttpError(
      400,
      "Explicit consent is required before external audio transcription.",
    );
  }

  const file = input.file;
  if (!file || file.size <= 0) {
    throw new TranscriptionHttpError(400, "Audio file is empty or missing.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new TranscriptionHttpError(
      413,
      "Audio payload exceeds the 3 MiB demonstration limit.",
    );
  }

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const baseMime = file.type.split(";")[0].trim().toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIMES.has(baseMime)) {
    throw new TranscriptionHttpError(
      415,
      "Unsupported audio format. Use WAV, MP3, WebM, OGG, M4A, or FLAC.",
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > MAX_AUDIO_BYTES) {
    throw new TranscriptionHttpError(
      413,
      "Audio payload exceeds the 3 MiB demonstration limit.",
    );
  }
  if (!hasValidAudioSignature(bytes, ext)) {
    throw new TranscriptionHttpError(
      415,
      "Audio file header does not match the declared audio format.",
    );
  }

  const cfg = resolveAiConfig();
  if (!cfg.sttApiKey) {
    throw new TranscriptionHttpError(
      503,
      "Speech-to-text credentials are not configured on the server.",
    );
  }

  if (!sttLimiter.tryAcquire()) {
    throw new TranscriptionHttpError(
      429,
      "Demonstration speech-to-text rate limit reached. Try again shortly.",
    );
  }

  try {
    const form = new FormData();
    form.append(
      "file",
      new Blob([bytes], { type: baseMime || "audio/wav" }),
      file.name || `demo.${ext}`,
    );
    form.append("model", cfg.sttModel);
    form.append("temperature", "0");
    form.append("response_format", "json");
    const lang = input.language ?? "auto";
    if (lang === "en" || lang === "hi") {
      form.append("language", lang);
    }

    let response: Response;
    try {
      response = await fetch(GROQ_STT_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.sttApiKey}`,
        },
        body: form,
        signal: AbortSignal.timeout(STT_TIMEOUT_MS),
      });
    } catch (err) {
      if (
        err instanceof Error &&
        (err.name === "TimeoutError" || err.name === "AbortError")
      ) {
        throw new TranscriptionHttpError(
          504,
          "Groq Whisper transcription timed out.",
        );
      }
      throw new TranscriptionHttpError(
        502,
        "Unable to reach Groq transcription service.",
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new TranscriptionHttpError(
        502,
        "Groq transcription credentials or model access rejected.",
      );
    }
    if (response.status === 429) {
      throw new TranscriptionHttpError(
        429,
        "Groq transcription rate limit reached. Try again shortly.",
      );
    }
    if (!response.ok) {
      throw new TranscriptionHttpError(
        502,
        `Groq transcription failed (${response.status}).`,
      );
    }

    const data = (await response.json()) as { text?: unknown };
    if (typeof data.text !== "string") {
      throw new TranscriptionHttpError(
        502,
        "Groq transcription returned an unexpected response.",
      );
    }

    // Redact common PII patterns immediately and never log raw audio or transcript text.
    const cleanText = redact(data.text);
    return {
      text: cleanText,
      redacted: true,
      provider: "Groq",
      model: cfg.sttModel,
      language: lang,
      disclaimer:
        "Transcribed via Groq Whisper for consented fictional demo use. Review and edit before local analysis; audio is not persisted.",
    };
  } finally {
    sttLimiter.release();
  }
}
