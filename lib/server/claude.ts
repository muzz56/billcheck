import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AnalysisSchema, type Analysis } from "@/lib/core/schema";
import { SYSTEM_PROMPT, buildUserMessage } from "@/lib/core/prompt";
import { normalizeAnalysis } from "@/lib/core/normalize";
import { costUsd } from "@/lib/core/pricing";

export const DEFAULT_MODEL = "claude-opus-5-5";

export class ModelUnavailableError extends Error {
  constructor(
    message: string,
    readonly reason: "no_key" | "refusal" | "rate_limited" | "overloaded" | "timeout" | "bad_output" | "api_error",
  ) {
    super(message);
  }
}

let client: Anthropic | null = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) throw new ModelUnavailableError("ANTHROPIC_API_KEY is not set", "no_key");
  client ??= new Anthropic({ timeout: 50_000, maxRetries: 1 });
  return client;
}

export async function analyzeWithClaude(bills: { label: string; text: string }[]) {
  const model = process.env.BILLCHECK_MODEL || DEFAULT_MODEL;
  const effort = (process.env.BILLCHECK_EFFORT as "low" | "medium" | "high" | undefined) || "low";
  const anthropic = getClient();

  let response;
  try {
    response = await anthropic.beta.messages.parse({
      model,
      max_tokens: 16000,
      // Server-side fallback: if a safety classifier declines, the API retries on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: betaZodOutputFormat(AnalysisSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserMessage(bills) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new ModelUnavailableError("Rate limited", "rate_limited");
    if (err instanceof Anthropic.APIConnectionTimeoutError) throw new ModelUnavailableError("Timed out", "timeout");
    if (err instanceof Anthropic.InternalServerError) throw new ModelUnavailableError("Overloaded", "overloaded");
    if (err instanceof Anthropic.AuthenticationError) throw new ModelUnavailableError("Bad API key", "no_key");
    if (err instanceof Anthropic.APIError) throw new ModelUnavailableError(`API error ${err.status ?? ""}`, "api_error");
    throw new ModelUnavailableError("Could not parse model output", "bad_output");
  }

  if (response.stop_reason === "refusal") throw new ModelUnavailableError("The model declined", "refusal");
  if (response.stop_reason === "max_tokens") throw new ModelUnavailableError("Output was cut off", "bad_output");
  const parsed = response.parsed_output as Analysis | null;
  if (!parsed) throw new ModelUnavailableError("No structured output", "bad_output");

  const inputTokens = response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0);
  const outputTokens = response.usage.output_tokens;
  return {
    analysis: normalizeAnalysis(parsed, bills.length),
    usage: {
      model: response.model,
      inputTokens,
      outputTokens,
      costUsd: costUsd(response.model, response.usage),
    },
  };
}
