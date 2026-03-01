import { UseAIRequest, UseAIRequestSchema, getRequiredAPIKey } from "./utils";
import { z as _z } from "zod";

let Anthropic: any;
let betaZodOutputFormat: any;
let cachedClient: any = null;
let cachedApiKey: string | null = null;

// Pure functional Anthropic interface factory
export const useAnthropic = async (
  request: UseAIRequest,
  zodSchema: _z.ZodType,
) => {
  const parsedRequest = UseAIRequestSchema.parse(request);
  const {
    system = "You are a helpful assistant.",
    content,
    provider = "anthropic",
    model = "claude-sonnet-4-5-20250929",
    description = "A simple conversation",
  } = parsedRequest;

  if (!Anthropic) {
    const anthropicModule = await import("@anthropic-ai/sdk");
    Anthropic = anthropicModule.Anthropic;
    const betaModule = await import("@anthropic-ai/sdk/helpers/beta/zod");
    betaZodOutputFormat = betaModule.betaZodOutputFormat;
  }

  const apiKey = parsedRequest.apiKey || getRequiredAPIKey("anthropic");
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new Anthropic({ apiKey });
    cachedApiKey = apiKey;
  }
  const client = cachedClient;

  const schema = betaZodOutputFormat(zodSchema);

  const response = await client.beta.messages.parse({
    model: model,
    max_tokens: 1024,
    temperature: 1,
    system,
    betas: ["structured-outputs-2025-11-13"],
    messages: [{ role: "user", content: content }],
    output_format: schema,
  });

  return {
    input: parsedRequest,
    output: response.parsed_output,
  };
};
