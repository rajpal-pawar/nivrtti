import type { AssistantFocus } from "../../domain/reasoning";
import type { Cluster } from "../../domain/clusters";

export type RedactedEvidenceItem = {
  id: string;
  text: string;
  filed: string;
  closure: string | null;
  status: string;
  language: string;
};

export type ProviderRequest = {
  cluster: Cluster;
  evidence: RedactedEvidenceItem[];
  focus: AssistantFocus;
  apiKey: string;
  model: string;
};

export type ProviderErrorKind =
  | "auth"
  | "rate_limit"
  | "timeout"
  | "invalid_request"
  | "server"
  | "invalid_output";

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly status?: number;
  readonly retryable: boolean;

  constructor(
    kind: ProviderErrorKind,
    message: string,
    status?: number,
    retryable = false,
  ) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
    this.status = status;
    this.retryable = retryable;
  }
}

export interface ReasoningProvider {
  readonly name: "Groq" | "Gemini";
  generate(request: ProviderRequest): Promise<unknown>;
}
