import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { reasoningSchema } from "../../../domain/reasoning";
import { buildUserPrompt, SYSTEM_INSTRUCTION } from "../prompt";
import {
  ProviderError,
  type ProviderRequest,
  type ReasoningProvider,
} from "../types";

export const geminiProvider: ReasoningProvider = {
  name: "Gemini",
  async generate(request: ProviderRequest): Promise<unknown> {
    const { cluster, evidence, focus, apiKey, model } = request;
    try {
      const client = new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: 8000, retryOptions: { attempts: 1 } },
      });
      const result = await client.models.generateContent({
        model,
        contents: buildUserPrompt(cluster, evidence, focus),
        config: {
          abortSignal: AbortSignal.timeout(8500),
          maxOutputTokens: 2000,
          temperature: 0.15,
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(reasoningSchema),
        },
      });
      if (!result.text) {
        throw new ProviderError(
          "invalid_output",
          "Gemini returned an empty response.",
        );
      }
      return JSON.parse(result.text);
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError(
        "server",
        "Gemini unavailable or evidence validation failed.",
      );
    }
  },
};
