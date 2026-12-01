export type AiProviderName = "groq" | "gemini";

export type AiConfig = {
  provider: AiProviderName;
  apiKey: string | undefined;
  model: string;
  sttApiKey: string | undefined;
  sttModel: string;
};

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const DEFAULT_GROQ_STT_MODEL = "whisper-large-v3-turbo";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function resolveAiConfig(): AiConfig {
  const explicit = process.env.AI_PROVIDER?.trim().toLowerCase();
  const groqKey = process.env.GROQ_API_KEY?.trim() || undefined;
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || undefined;

  let provider: AiProviderName = "groq";
  if (explicit === "gemini") {
    provider = "gemini";
  } else if (explicit === "groq") {
    provider = "groq";
  } else if (!groqKey && geminiKey) {
    provider = "gemini";
  }

  const groqModel = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const geminiModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const sttModel =
    process.env.GROQ_STT_MODEL?.trim() || DEFAULT_GROQ_STT_MODEL;

  return {
    provider,
    apiKey: provider === "groq" ? groqKey : geminiKey,
    model: provider === "groq" ? groqModel : geminiModel,
    sttApiKey: groqKey,
    sttModel,
  };
}

export function publicAiStatus() {
  const cfg = resolveAiConfig();
  return {
    provider: cfg.provider,
    model: cfg.model,
    reasoningConfigured: Boolean(cfg.apiKey),
    sttProvider: "groq" as const,
    sttModel: cfg.sttModel,
    sttConfigured: Boolean(cfg.sttApiKey),
  };
}
