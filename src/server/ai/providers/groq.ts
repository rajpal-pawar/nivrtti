import {
  buildUserPrompt,
  strictReasoningJsonSchema,
  SYSTEM_INSTRUCTION,
} from "../prompt";
import {
  ProviderError,
  type ProviderRequest,
  type ReasoningProvider,
} from "../types";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_TIMEOUT_MS = 9000;

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function classifyHttpError(status: number): ProviderError {
  if (status === 401 || status === 403) {
    return new ProviderError(
      "auth",
      "Groq authentication or model access failed.",
      status,
      false,
    );
  }
  if (status === 429) {
    return new ProviderError(
      "rate_limit",
      "Groq rate limit reached for this demo.",
      status,
      false,
    );
  }
  if (status === 400 || status === 404 || status === 422) {
    return new ProviderError(
      "invalid_request",
      "Groq model or schema request was rejected.",
      status,
      false,
    );
  }
  const transient = status === 502 || status === 503 || status === 504;
  return new ProviderError(
    "server",
    `Groq service error (${status}).`,
    status,
    transient,
  );
}

async function callGroqOnce(request: ProviderRequest): Promise<unknown> {
  const { cluster, evidence, focus, apiKey, model } = request;
  const payload: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: SYSTEM_INSTRUCTION },
      { role: "user", content: buildUserPrompt(cluster, evidence, focus) },
    ],
    temperature: 0.15,
    max_completion_tokens: 2200,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "nivrtti_cluster_reasoning",
        strict: true,
        schema: strictReasoningJsonSchema,
      },
    },
  };
  if (model.includes("gpt-oss")) {
    payload.reasoning_effort = "low";
  }

  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")
    ) {
      throw new ProviderError(
        "timeout",
        "Groq inference timed out.",
        undefined,
        false,
      );
    }
    throw new ProviderError(
      "server",
      "Groq network request failed.",
      undefined,
      true,
    );
  }

  if (!response.ok) {
    throw classifyHttpError(response.status);
  }

  const body = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = body.choices?.[0]?.message?.content;
  if (!content) {
    throw new ProviderError(
      "invalid_output",
      "Groq returned an empty response.",
      response.status,
      false,
    );
  }

  try {
    return JSON.parse(stripJsonFence(content));
  } catch {
    throw new ProviderError(
      "invalid_output",
      "Groq output was not valid JSON.",
      response.status,
      false,
    );
  }
}

export const groqProvider: ReasoningProvider = {
  name: "Groq",
  async generate(request: ProviderRequest): Promise<unknown> {
    try {
      return await callGroqOnce(request);
    } catch (err) {
      if (err instanceof ProviderError && err.retryable) {
        await new Promise((r) => setTimeout(r, 250));
        return callGroqOnce(request);
      }
      throw err;
    }
  },
};
